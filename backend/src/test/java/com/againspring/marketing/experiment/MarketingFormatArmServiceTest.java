package com.againspring.marketing.experiment;

import com.againspring.domain.marketing.MarketingFormatArmEntity;
import com.againspring.domain.marketing.MarketingPublicationOutcome;
import com.againspring.repository.marketing.MarketingFormatArmRepository;
import com.againspring.repository.marketing.MarketingPublicationOutcomeRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MarketingFormatArmServiceTest {

    private static final String PLAT = "youtube_shorts";
    private static final Instant NOW = Instant.parse("2026-11-21T00:00:00Z");

    @Mock MarketingFormatArmRepository armRepository;
    @Mock MarketingPublicationOutcomeRepository outcomeRepository;
    @Mock MarketingExperimentSettings settings;

    MarketingFormatArmService service;

    @BeforeEach
    void setUp() {
        service = new MarketingFormatArmService(armRepository, outcomeRepository, settings,
            Clock.fixed(NOW, ZoneOffset.UTC));
        lenient().when(settings.isEnabled()).thenReturn(true);
        lenient().when(settings.minSamples()).thenReturn(8);
    }

    private static MarketingFormatArmEntity arm(String key) {
        return MarketingFormatArmEntity.builder().armKey(key).renderProfile("marketing_hook_a")
            .scriptStyle("narrative").commentCount(0).outroMode("vote_reveal").enabled(true).build();
    }

    private static MarketingPublicationOutcome outcome(String arm, double reward) {
        return MarketingPublicationOutcome.builder().formatArm(arm).reward(reward)
            .status(MarketingPublicationOutcome.SCORED).platform(PLAT).build();
    }

    private void enabledArms(String... keys) {
        List<MarketingFormatArmEntity> list = new ArrayList<>();
        for (String k : keys) {
            list.add(arm(k));
        }
        when(armRepository.findByEnabledTrueOrderByArmKeyAsc()).thenReturn(list);
    }

    private void assigned(String key, long n) {
        lenient().when(armRepository.countAssignedSinceForPlatform(eq(key), eq(PLAT), any())).thenReturn(n);
    }

    private void outcomes(MarketingPublicationOutcome... rows) {
        lenient().when(outcomeRepository.findByPlatformAndStatusAndExcludedFalseAndPublishedAtGreaterThanEqual(
            eq(PLAT), eq("SCORED"), any())).thenReturn(List.of(rows));
    }

    @Test
    void experimentOff_returnsEmpty() {
        when(settings.isEnabled()).thenReturn(false);
        assertThat(service.pickForAutoJob(PLAT)).isEmpty();
    }

    @Test
    void nonVideoPlatform_returnsEmpty() {
        assertThat(service.pickForAutoJob("x_thread")).isEmpty();
    }

    @Test
    void noEnabledArm_returnsEmpty() {
        when(armRepository.findByEnabledTrueOrderByArmKeyAsc()).thenReturn(List.of());
        assertThat(service.pickForAutoJob(PLAT)).isEmpty();
    }

    @Test
    void singleArm_isAlwaysPicked() {
        enabledArms("baseline");
        assertThat(service.pickForAutoJob(PLAT)).get().extracting(FormatArm::key).isEqualTo("baseline");
    }

    @Test
    void underSampledArm_winsWithFewestAssigned_tieBreakByKey() {
        enabledArms("baseline", "dilemma", "short_reveal");
        assigned("baseline", 20);
        assigned("dilemma", 3);
        assigned("short_reveal", 3);
        outcomes();
        assertThat(service.pickForAutoJob(PLAT)).get().extracting(FormatArm::key).isEqualTo("dilemma");
    }

    @Test
    void allFilled_ucbPicksHigherMeanReward() {
        enabledArms("baseline", "dilemma");
        assigned("baseline", 10);
        assigned("dilemma", 10);
        List<MarketingPublicationOutcome> rows = new ArrayList<>();
        for (int i = 0; i < 10; i++) {
            rows.add(outcome("baseline", 1.0));
            rows.add(outcome("dilemma", 3.0));
        }
        outcomes(rows.toArray(new MarketingPublicationOutcome[0]));
        assertThat(service.pickForAutoJob(PLAT)).get().extracting(FormatArm::key).isEqualTo("dilemma");
    }

    @Test
    void allFilled_armWithZeroOutcomes_isTreatedLikeUnderSampled() {
        enabledArms("baseline", "dilemma");
        assigned("baseline", 10);
        assigned("dilemma", 9);
        outcomes(outcome("baseline", 5.0), outcome("baseline", 5.0));
        assertThat(service.pickForAutoJob(PLAT)).get().extracting(FormatArm::key).isEqualTo("dilemma");
    }

    @Test
    void ucb_exploresLessSampledArmWhenMeansEqual() {
        enabledArms("baseline", "dilemma");
        assigned("baseline", 10);
        assigned("dilemma", 10);
        List<MarketingPublicationOutcome> rows = new ArrayList<>();
        for (int i = 0; i < 20; i++) {
            rows.add(outcome("baseline", 2.0));
        }
        for (int i = 0; i < 2; i++) {
            rows.add(outcome("dilemma", 2.0));
        }
        outcomes(rows.toArray(new MarketingPublicationOutcome[0]));
        assertThat(service.pickForAutoJob(PLAT)).get().extracting(FormatArm::key).isEqualTo("dilemma");
    }

    @Test
    void find_unknownKey_empty() {
        when(armRepository.findById("nope")).thenReturn(Optional.empty());
        assertThat(service.find("nope")).isEmpty();
    }

    // ── balanced (블록 무작위 균등 배정) ─────────────────────────────

    private void balanced(java.time.Instant epoch) {
        when(settings.isBalancedAllocation()).thenReturn(true);
        when(settings.epoch()).thenReturn(Optional.ofNullable(epoch));
    }

    private void live(String key, long n) {
        lenient().when(armRepository.countLiveAssignedSinceForPlatform(eq(key), eq(PLAT), any())).thenReturn(n);
    }

    @Test
    void balanced_picksArmWithFewestLiveAssignments_andNeverReadsRewards() {
        balanced(null);
        enabledArms("baseline", "kinetic_reveal", "short_reveal");
        live("baseline", 5);
        live("kinetic_reveal", 5);
        live("short_reveal", 4);

        assertThat(service.pickForAutoJob(PLAT)).get().extracting(FormatArm::key).isEqualTo("short_reveal");
        org.mockito.Mockito.verifyNoInteractions(outcomeRepository);
    }

    @Test
    void balanced_tieIsBrokenAtRandom_notByKeyOrder() {
        balanced(null);
        enabledArms("baseline", "kinetic_reveal", "short_reveal");
        live("baseline", 2);
        live("kinetic_reveal", 2);
        live("short_reveal", 2);

        java.util.Set<String> seen = new java.util.HashSet<>();
        service.setRandom(new java.util.Random(7));
        for (int i = 0; i < 60; i++) {
            seen.add(service.pickForAutoJob(PLAT).orElseThrow().key());
        }
        assertThat(seen).containsExactlyInAnyOrder("baseline", "kinetic_reveal", "short_reveal");
    }

    @Test
    void balanced_tieExcludesArmsAheadOfTheMinimum() {
        balanced(null);
        enabledArms("baseline", "kinetic_reveal", "short_reveal");
        live("baseline", 3);
        live("kinetic_reveal", 2);
        live("short_reveal", 2);

        service.setRandom(new java.util.Random(1));
        for (int i = 0; i < 30; i++) {
            assertThat(service.pickForAutoJob(PLAT).orElseThrow().key()).isNotEqualTo("baseline");
        }
    }

    @Test
    void balanced_countsFromEpoch_whenSet() {
        java.time.Instant epoch = Instant.parse("2026-11-15T00:00:00Z");
        balanced(epoch);
        enabledArms("baseline", "short_reveal");
        when(armRepository.countLiveAssignedSinceForPlatform("baseline", PLAT, epoch)).thenReturn(1L);
        when(armRepository.countLiveAssignedSinceForPlatform("short_reveal", PLAT, epoch)).thenReturn(0L);

        assertThat(service.pickForAutoJob(PLAT)).get().extracting(FormatArm::key).isEqualTo("short_reveal");
    }

    @Test
    void balanced_withoutEpoch_fallsBackToAssignWindow() {
        balanced(null);
        enabledArms("baseline", "short_reveal");
        java.time.Instant since = NOW.minus(java.time.Duration.ofDays(MarketingFormatArmService.ASSIGN_WINDOW_DAYS));
        when(armRepository.countLiveAssignedSinceForPlatform("baseline", PLAT, since)).thenReturn(0L);
        when(armRepository.countLiveAssignedSinceForPlatform("short_reveal", PLAT, since)).thenReturn(3L);

        assertThat(service.pickForAutoJob(PLAT)).get().extracting(FormatArm::key).isEqualTo("baseline");
    }

    @Test
    void ucbMode_doesNotUseBalancedCounts() {
        enabledArms("baseline", "dilemma");
        assigned("baseline", 20);
        assigned("dilemma", 3);
        outcomes();

        assertThat(service.pickForAutoJob(PLAT)).get().extracting(FormatArm::key).isEqualTo("dilemma");
        org.mockito.Mockito.verify(armRepository, org.mockito.Mockito.never())
            .countLiveAssignedSinceForPlatform(any(), any(), any());
    }

    @Test
    void progress_reportsScoredAgainstTarget_perPlatformAndArm() {
        when(settings.targetOutcomesPerArm()).thenReturn(2);
        when(settings.epoch()).thenReturn(Optional.empty());
        enabledArms("baseline", "short_reveal");
        outcomes(outcome("baseline", 1.0), outcome("baseline", 1.0), outcome("short_reveal", 1.0),
            outcome("dilemma", 9.0));
        lenient().when(outcomeRepository.findByPlatformAndStatusAndExcludedFalseAndPublishedAtGreaterThanEqual(
            eq("instagram_reels"), eq("SCORED"), any())).thenReturn(List.of());
        live("baseline", 4);

        List<MarketingFormatArmService.ArmProgress> p = service.progress();

        assertThat(p).hasSize(4);
        assertThat(p.get(0)).isEqualTo(
            new MarketingFormatArmService.ArmProgress(PLAT, "baseline", 4, 2, 2, true));
        assertThat(p.get(1)).isEqualTo(
            new MarketingFormatArmService.ArmProgress(PLAT, "short_reveal", 0, 1, 2, false));
        assertThat(p.get(2).platform()).isEqualTo("instagram_reels");
        assertThat(p.get(2).reached()).isFalse();
    }
}
