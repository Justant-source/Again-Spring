package com.againspring.marketing;

import com.againspring.domain.marketing.XOpsAction;
import com.againspring.domain.marketing.XOriginalPostStats;
import com.againspring.repository.marketing.XOpsActionRepository;
import com.againspring.repository.marketing.XOriginalPostStatsRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class XOriginalPostStatsCollectorTest {

    @Mock
    private AsmClient asmClient;
    @Mock
    private AsmProperties asmProperties;
    @Mock
    private MarketingXOpsSettingsService settingsService;
    @Mock
    private XOpsActionRepository actionRepository;
    @Mock
    private XOriginalPostStatsRepository statsRepository;
    @Mock
    private XOpsActionLedger ledger;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final Instant now = Instant.parse("2026-12-01T22:10:00Z");
    private final List<XOriginalPostStats> saved = new ArrayList<>();
    private XOriginalPostStatsCollector collector;

    @BeforeEach
    void setUp() {
        collector = new XOriginalPostStatsCollector(asmClient, asmProperties, settingsService,
            actionRepository, statsRepository, ledger, objectMapper);
        when(asmProperties.isEnabled()).thenReturn(true);
        when(settingsService.originalStatsEnabled()).thenReturn(true);
        when(statsRepository.save(any(XOriginalPostStats.class))).thenAnswer(inv -> {
            saved.add(inv.getArgument(0));
            return inv.getArgument(0);
        });
    }

    private XOpsAction original(long id, String tweetId, String linkTweetId, String placement) {
        return XOpsAction.builder()
            .id(id).kind(XOpsAction.Kind.ORIGINAL).status(XOpsAction.Status.POSTED)
            .parentTweetId("post_" + id).postedTweetId(tweetId)
            .linkTweetId(linkTweetId).linkPlacement(placement)
            .createdAt(now.minus(30, ChronoUnit.HOURS)).build();
    }

    private void posted(XOpsAction... rows) {
        when(actionRepository
            .findByKindAndStatusAndCreatedAtGreaterThanEqualAndCreatedAtLessThanOrderByCreatedAtAsc(
                any(), any(), any(), any())).thenReturn(List.of(rows));
    }

    private JsonNode json(String raw) throws Exception {
        return objectMapper.readTree(raw);
    }

    @Test
    void asmDisabled_neverCallsAsm() {
        when(asmProperties.isEnabled()).thenReturn(false);

        var summary = collector.collect(3, 0, 4, now);

        assertThat(summary.stoppedBy()).isEqualTo("ASM_DISABLED");
        verifyNoInteractions(asmClient, actionRepository);
    }

    @Test
    void settingOff_skipsScheduledRun() {
        when(settingsService.originalStatsEnabled()).thenReturn(false);

        assertThat(collector.collectScheduled(now).stoppedBy()).isEqualTo("SETTING_OFF");
        verifyNoInteractions(asmClient);
    }

    @Test
    void settingOff_skipsManualRunToo() {
        when(settingsService.originalStatsEnabled()).thenReturn(false);

        assertThat(collector.collect(3, 0, 4, now).stoppedBy()).isEqualTo("SETTING_OFF");
        verifyNoInteractions(asmClient, actionRepository);
    }

    @Test
    void scheduledWindow_skipsPostsYoungerThanMinAge() {
        posted();
        collector.collectScheduled(now);

        ArgumentCaptor<Instant> since = ArgumentCaptor.forClass(Instant.class);
        ArgumentCaptor<Instant> until = ArgumentCaptor.forClass(Instant.class);
        verify(actionRepository)
            .findByKindAndStatusAndCreatedAtGreaterThanEqualAndCreatedAtLessThanOrderByCreatedAtAsc(
                any(), any(), since.capture(), until.capture());
        assertThat(since.getValue()).isEqualTo(now.minus(3, ChronoUnit.DAYS));
        assertThat(until.getValue()).isEqualTo(now.minus(20, ChronoUnit.HOURS));
        verify(asmClient, never()).collectXPostStats(any());
    }

    @Test
    void storesMetrics_andBackfillsDiscoveredLinkId() throws Exception {
        posted(original(1, "100", null, null), original(2, "200", "201", "PROFILE"),
            original(3, "not-numeric", null, null));
        when(asmClient.collectXPostStats(any())).thenReturn(json("""
            {"results":[
              {"tweet_id":"100","collected_at":"2026-12-01T22:00:00Z","partial":false,"error":null,
               "metrics":{"impressions":480,"likes":3,"profile_visits":2,"link_clicks":null},
               "link":{"tweet_id":"101","discovered":true,"error":null,
                       "metrics":{"impressions":40,"link_clicks":6}}},
              {"tweet_id":"200","collected_at":"2026-12-01T22:00:10Z","partial":true,
               "error":"analytics not readable: Upgrade","metrics":{"impressions":90},"link":null}
            ],"count":2}"""));

        var summary = collector.collect(3, 0, 10, now);

        assertThat(summary.requested()).isEqualTo(2);
        assertThat(summary.stored()).isEqualTo(2);
        assertThat(summary.partial()).isEqualTo(1);
        assertThat(summary.errors()).isZero();

        ArgumentCaptor<JsonNode> body = ArgumentCaptor.forClass(JsonNode.class);
        verify(asmClient).collectXPostStats(body.capture());
        JsonNode posts = body.getValue().get("posts");
        // newest-first of the repository order
        assertThat(posts.get(0).get("tweet_id").asText()).isEqualTo("200");
        assertThat(posts.get(0).get("link_tweet_id").asText()).isEqualTo("201");
        assertThat(posts.get(0).get("want_link").asBoolean()).isFalse();
        assertThat(posts.get(1).get("tweet_id").asText()).isEqualTo("100");
        assertThat(posts.get(1).has("link_tweet_id")).isFalse();
        assertThat(posts.get(1).get("want_link").asBoolean()).isTrue();
        assertThat(body.getValue().get("analytics").asBoolean()).isTrue();

        XOriginalPostStats first = saved.stream().filter(s -> s.getTweetId().equals("100")).findFirst().orElseThrow();
        assertThat(first.getActionId()).isEqualTo(1L);
        assertThat(first.getPostId()).isEqualTo("post_1");
        assertThat(first.getLinkTweetId()).isEqualTo("101");
        assertThat(objectMapper.readTree(first.getMetricsJson()).get("impressions").asLong()).isEqualTo(480);
        assertThat(objectMapper.readTree(first.getMetricsJson()).get("link_clicks").isNull()).isTrue();
        assertThat(objectMapper.readTree(first.getLinkMetricsJson()).get("link_clicks").asLong()).isEqualTo(6);
        assertThat(first.getCollectedAt()).isEqualTo(Instant.parse("2026-12-01T22:00:00Z"));

        XOriginalPostStats second = saved.stream().filter(s -> s.getTweetId().equals("200")).findFirst().orElseThrow();
        assertThat(second.getLinkMetricsJson()).isNull();
        assertThat(second.getPartial()).isTrue();
        assertThat(second.getErrorMessage()).contains("Upgrade");

        verify(ledger).recordOriginalLink("100", null, "101");
        verify(ledger, times(1)).recordOriginalLink(any(), any(), any());
    }

    @Test
    void loginWall_stopsBeforeNextBatch() throws Exception {
        posted(original(1, "101", null, null), original(2, "102", null, null), original(3, "103", null, null),
            original(4, "104", null, null), original(5, "105", null, null));
        when(asmClient.collectXPostStats(any())).thenReturn(json("""
            {"results":[
              {"tweet_id":"105","partial":true,"metrics":{},
               "error":"x login wall — storage_state expired, reseed X session","link":null},
              {"tweet_id":"104","partial":true,"metrics":{},"error":"skipped — x session expired earlier in this batch"}
            ]}"""));

        var summary = collector.collect(3, 0, 10, now);

        verify(asmClient, times(1)).collectXPostStats(any());
        assertThat(summary.stoppedBy()).isEqualTo("X_SESSION_EXPIRED");
        assertThat(summary.requested()).isEqualTo(5);
        assertThat(summary.stored()).isEqualTo(2);
        assertThat(summary.errors()).isEqualTo(2);
    }

    @Test
    void asmFailure_stopsRunWithoutStoring() {
        posted(original(1, "101", null, null));
        when(asmClient.collectXPostStats(any())).thenThrow(new AsmUnavailableException("timeout"));

        var summary = collector.collect(3, 0, 10, now);

        assertThat(summary.stoppedBy()).isEqualTo("ASM_ERROR");
        assertThat(summary.errors()).isEqualTo(1);
        verify(statsRepository, never()).save(any());
    }
}
