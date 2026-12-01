package com.againspring.marketing;

import com.againspring.domain.marketing.XOpsAction;
import com.againspring.domain.marketing.XOriginalPostStats;
import com.againspring.repository.marketing.XOpsActionRepository;
import com.againspring.repository.marketing.XOriginalPostStatsRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class XOriginalPostReportServiceTest {

    @Mock
    private XOpsActionRepository actionRepository;
    @Mock
    private XOriginalPostStatsRepository statsRepository;
    @Mock
    private JdbcTemplate jdbcTemplate;

    private XOriginalPostReportService service;

    /** 2026-12-01 20:00 KST → windows end at 2026-12-02 00:00 KST. */
    private final Instant now = Instant.parse("2026-12-01T11:00:00Z");

    @BeforeEach
    void setUp() {
        service = new XOriginalPostReportService(actionRepository, statsRepository, jdbcTemplate, new ObjectMapper());
    }

    private XOpsAction original(long id, String createdAt, String placement, String linkTweetId) {
        return XOpsAction.builder()
            .id(id).kind(XOpsAction.Kind.ORIGINAL).status(XOpsAction.Status.POSTED)
            .parentTweetId("post_" + id).postedTweetId("9" + id)
            .linkPlacement(placement).linkTweetId(linkTweetId)
            .createdAt(Instant.parse(createdAt)).build();
    }

    private XOriginalPostStats snap(long actionId, String at, String metrics, String link) {
        return XOriginalPostStats.builder().actionId(actionId).postId("post_" + actionId).tweetId("9" + actionId)
            .collectedAt(Instant.parse(at)).metricsJson(metrics).linkMetricsJson(link).build();
    }

    @Test
    void report_joinsStatsAndHumanVisits_andSplitsWindows() {
        when(actionRepository
            .findByKindAndStatusAndCreatedAtGreaterThanEqualAndCreatedAtLessThanOrderByCreatedAtAsc(
                eq(XOpsAction.Kind.ORIGINAL), eq(XOpsAction.Status.POSTED), any(), any()))
            .thenReturn(List.of(
                original(1, "2026-11-10T03:30:00Z", null, null),        // previous window, pre-V136 row
                original(2, "2026-11-25T03:30:00Z", "REPLY", "92x"),    // current window
                original(3, "2026-11-25T10:30:00Z", "REPLY", null),     // current window, same KST day
                original(4, "2026-11-30T15:30:00Z", "PROFILE", null))); // 2026-12-01 00:30 KST
        when(statsRepository.findByActionIdInOrderByCollectedAtAsc(any())).thenReturn(List.of(
            snap(2, "2026-11-26T22:10:00Z", "{\"impressions\":300,\"likes\":2,\"profile_visits\":4}",
                "{\"impressions\":30,\"link_clicks\":5}"),
            // later failed scrape: must not erase the numbers above
            snap(2, "2026-11-27T22:10:00Z", "{}", null),
            snap(3, "2026-11-26T22:10:00Z", "{\"impressions\":500,\"link_clicks\":null}",
                "{\"impressions\":20,\"link_clicks\":null}"),
            snap(4, "2026-12-01T10:00:00Z", "{\"views\":100}", null)));
        when(jdbcTemplate.queryForList(contains("utm_campaign = ?"), eq("story_scoop"), any()))
            .thenReturn(List.of(
                Map.of("utm_content", "post_2_reply", "hits", 4L, "human_visits", 3L, "human_visitors", 2L),
                Map.of("utm_content", "post_2_master", "hits", 1L, "human_visits", 1L, "human_visitors", 1L),
                Map.of("utm_content", "post_1_master", "hits", 2L, "human_visits", 0L, "human_visitors", 0L),
                Map.of("utm_content", "nounderscore", "hits", 9L, "human_visits", 9L, "human_visitors", 9L)));
        when(jdbcTemplate.queryForObject(anyString(),
            eq(Long.class), any(), any(), eq("x_profile"))).thenReturn(1L);
        when(jdbcTemplate.queryForList(contains("FROM posts"), any(Object[].class)))
            .thenReturn(List.of(Map.of("id", "post_2", "title", "제목")));

        XOriginalPostReportService.ReportDto dto = service.report(14, 2, now);

        assertThat(dto.windowDays()).isEqualTo(14);
        assertThat(dto.profileUrl()).contains("utm_campaign=x_profile");
        // newest first
        assertThat(dto.posts()).extracting(XOriginalPostReportService.PostRow::actionId)
            .containsExactly(4L, 3L, 2L, 1L);

        XOriginalPostReportService.PostRow p2 = dto.posts().get(2);
        assertThat(p2.title()).isEqualTo("제목");
        assertThat(p2.placement()).isEqualTo("REPLY");
        assertThat(p2.impressions()).isEqualTo(300L);
        assertThat(p2.likes()).isEqualTo(2L);
        assertThat(p2.profileVisits()).isEqualTo(4L);
        assertThat(p2.linkImpressions()).isEqualTo(30L);
        assertThat(p2.linkClicks()).isEqualTo(5L);
        assertThat(p2.collectedAt()).isEqualTo("2026-11-26T22:10:00Z");
        assertThat(p2.landingHits()).isEqualTo(5L);
        assertThat(p2.humanVisits()).isEqualTo(4L);
        assertThat(p2.humanVisitors()).isEqualTo(3L);
        assertThat(p2.tweetUrl()).isEqualTo("https://x.com/i/web/status/92");

        XOriginalPostReportService.PostRow p3 = dto.posts().get(1);
        assertThat(p3.linkClicks()).isNull(); // not shown by X != 0
        assertThat(p3.humanVisitors()).isZero();

        XOriginalPostReportService.PostRow p1 = dto.posts().get(3);
        assertThat(p1.placement()).isEqualTo("REPLY"); // pre-V136 rows were all self-replies
        assertThat(p1.impressions()).isNull();
        assertThat(p1.landingHits()).isEqualTo(2L);

        XOriginalPostReportService.PostRow p4 = dto.posts().get(0);
        assertThat(p4.postedDateKst()).isEqualTo("2026-12-01");
        assertThat(p4.impressions()).isEqualTo(100L);

        XOriginalPostReportService.WindowRow current = dto.windows().get(0);
        assertThat(current.startKst()).isEqualTo("2026-11-18");
        assertThat(current.endKst()).isEqualTo("2026-12-02");
        assertThat(current.placement()).isEqualTo("MIXED");
        assertThat(current.originals()).isEqualTo(3);
        assertThat(current.activeDays()).isEqualTo(2);
        assertThat(current.originalsPerActiveDay()).isEqualTo(1.5);
        assertThat(current.measured()).isEqualTo(3);
        assertThat(current.impressions()).isEqualTo(900L);
        assertThat(current.medianImpressions()).isEqualTo(300L);
        assertThat(current.linkClicksMeasured()).isEqualTo(1);
        assertThat(current.linkClicks()).isEqualTo(5L);
        assertThat(current.scoopHumanVisitors()).isEqualTo(3L);
        assertThat(current.profileHumanVisitors()).isEqualTo(1L);
        assertThat(current.humansPerOriginal()).isEqualTo(1.33);
        assertThat(current.humansPer1kImpressions()).isEqualTo(4.44);

        XOriginalPostReportService.WindowRow previous = dto.windows().get(1);
        assertThat(previous.startKst()).isEqualTo("2026-11-04");
        assertThat(previous.endKst()).isEqualTo("2026-11-18");
        assertThat(previous.placement()).isEqualTo("REPLY");
        assertThat(previous.originals()).isEqualTo(1);
        assertThat(previous.measured()).isZero();
        assertThat(previous.impressions()).isNull();
        assertThat(previous.linkClicks()).isNull();
        assertThat(previous.humansPer1kImpressions()).isNull();
    }

    @Test
    void emptyWindow_hasNoRatios() {
        XOriginalPostReportService.WindowRow row =
            XOriginalPostReportService.summarize("2026-11-04", "2026-11-18", List.of(), 2);
        assertThat(row.placement()).isEqualTo("(none)");
        assertThat(row.originals()).isZero();
        assertThat(row.originalsPerActiveDay()).isZero();
        assertThat(row.humansPerOriginal()).isNull();
        assertThat(row.profileHumanVisitors()).isEqualTo(2L);
    }

    @Test
    void helpers() {
        assertThat(XOriginalPostReportService.postIdOfContent("post_ab12_reply")).isEqualTo("post_ab12");
        assertThat(XOriginalPostReportService.postIdOfContent("post_ab12_master")).isEqualTo("post_ab12");
        assertThat(XOriginalPostReportService.postIdOfContent("plain")).isNull();
        assertThat(XOriginalPostReportService.postIdOfContent(null)).isNull();
        assertThat(XOriginalPostReportService.median(List.of(10L, 30L))).isEqualTo(20L);
        assertThat(XOriginalPostReportService.median(List.of(5L, 1L, 9L))).isEqualTo(5L);
        assertThat(XOriginalPostReportService.median(List.of())).isNull();
    }
}
