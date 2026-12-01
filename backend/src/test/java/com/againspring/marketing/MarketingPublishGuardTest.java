package com.againspring.marketing;

import com.againspring.domain.marketing.MarketingJob;
import com.againspring.repository.marketing.MarketingJobRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MarketingPublishGuardTest {

    private static final Instant NOW = Instant.parse("2026-11-21T08:59:42Z");

    @Mock
    MarketingJobRepository marketingJobRepository;

    MarketingPublishGuard guard;

    @BeforeEach
    void setUp() {
        guard = new MarketingPublishGuard(marketingJobRepository, new ObjectMapper());
    }

    private static MarketingJob job(String targets, boolean test) {
        return MarketingJob.builder().id(4139L).postId("p").status("READY")
            .targets(targets).autoPublish(true).testJob(test).build();
    }

    @Test
    void defaults_asGated_3per60min_xThread4() {
        assertThat(guard.isAsGated()).isTrue();
        assertThat(guard.capFor("youtube_shorts")).isEqualTo(3);
        assertThat(guard.capFor("instagram_reels")).isEqualTo(3);
        assertThat(guard.capFor("instagram_feed")).isEqualTo(3);
        assertThat(guard.capFor("x_thread")).isEqualTo(4);
    }

    @Test
    void testJob_isAlwaysBlocked_evenWithBurstDisabled() {
        ReflectionTestUtils.setField(guard, "burstEnabled", false);

        assertThatThrownBy(() -> guard.assertPublishable(job("[\"youtube_shorts\"]", true), NOW))
            .isInstanceOfSatisfying(MarketingPublishBlockedException.class,
                e -> assertThat(e.getReason()).isEqualTo(MarketingPublishBlockedException.Reason.TEST_JOB));
        verify(marketingJobRepository, never()).countPublishRequestsSince(anyString(), any());
    }

    @Test
    void underCap_allowed_countsLast60Minutes() {
        when(marketingJobRepository.countPublishRequestsSince(eq("youtube_shorts"), any())).thenReturn(2L);

        assertThatCode(() -> guard.assertPublishable(job("[\"youtube_shorts\"]", false), NOW))
            .doesNotThrowAnyException();
        verify(marketingJobRepository).countPublishRequestsSince("youtube_shorts", NOW.minusSeconds(3600));
    }

    @Test
    void atCap_heldAsBurst_withPlatform() {
        // 2026-11-21: 31분 안에 YouTube 7건 → 4건째부터 보류돼야 한다.
        when(marketingJobRepository.countPublishRequestsSince(eq("youtube_shorts"), any())).thenReturn(3L);

        assertThatThrownBy(() -> guard.assertPublishable(job("[\"youtube_shorts\"]", false), NOW))
            .isInstanceOfSatisfying(MarketingPublishBlockedException.class, e -> {
                assertThat(e.getReason()).isEqualTo(MarketingPublishBlockedException.Reason.BURST);
                assertThat(e.getPlatform()).isEqualTo("youtube_shorts");
            });
    }

    @Test
    void multiTarget_heldWhenAnyPlatformAtCap() {
        when(marketingJobRepository.countPublishRequestsSince(eq("instagram_reels"), any())).thenReturn(0L);
        when(marketingJobRepository.countPublishRequestsSince(eq("youtube_shorts"), any())).thenReturn(3L);

        assertThatThrownBy(() -> guard.assertPublishable(
            job("[\"instagram_reels\",\"youtube_shorts\"]", false), NOW))
            .isInstanceOfSatisfying(MarketingPublishBlockedException.class,
                e -> assertThat(e.getPlatform()).isEqualTo("youtube_shorts"));
    }

    @Test
    void xThread_usesOwnCap() {
        when(marketingJobRepository.countPublishRequestsSince(eq("x_thread"), any())).thenReturn(3L);
        assertThatCode(() -> guard.assertPublishable(job("[\"x_thread\"]", false), NOW))
            .doesNotThrowAnyException();

        when(marketingJobRepository.countPublishRequestsSince(eq("x_thread"), any())).thenReturn(4L);
        assertThatThrownBy(() -> guard.assertPublishable(job("[\"x_thread\"]", false), NOW))
            .isInstanceOf(MarketingPublishBlockedException.class);
    }

    @Test
    void burstDisabled_allowsNonTestJob() {
        ReflectionTestUtils.setField(guard, "burstEnabled", false);

        assertThatCode(() -> guard.assertPublishable(job("[\"youtube_shorts\"]", false), NOW))
            .doesNotThrowAnyException();
        verify(marketingJobRepository, never()).countPublishRequestsSince(anyString(), any());
    }

    @Test
    void configurableWindowAndCap() {
        ReflectionTestUtils.setField(guard, "windowMinutes", 30);
        ReflectionTestUtils.setField(guard, "maxPerWindow", 1);
        when(marketingJobRepository.countPublishRequestsSince(eq("instagram_reels"), any())).thenReturn(1L);

        assertThatThrownBy(() -> guard.assertPublishable(job("[\"instagram_reels\"]", false), NOW))
            .isInstanceOf(MarketingPublishBlockedException.class);
        verify(marketingJobRepository).countPublishRequestsSince("instagram_reels", NOW.minusSeconds(1800));
    }
}
