package com.againspring.marketing.experiment;

import com.againspring.domain.ai.SystemSetting;
import com.againspring.repository.ai.SystemSettingRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MarketingExperimentSettingsTest {

    @Mock SystemSettingRepository repo;
    @InjectMocks MarketingExperimentSettings settings;

    private void value(String key, String v) {
        when(repo.findById(key)).thenReturn(Optional.of(
            SystemSetting.builder().settingKey(key).settingValue(v).build()));
    }

    @Test
    void allocationMode_defaultsToUcb_whenMissingOrUnknown() {
        when(repo.findById(MarketingExperimentSettings.KEY_ALLOCATION_MODE)).thenReturn(Optional.empty());
        assertThat(settings.allocationMode()).isEqualTo("ucb");
        assertThat(settings.isBalancedAllocation()).isFalse();

        value(MarketingExperimentSettings.KEY_ALLOCATION_MODE, "thompson");
        assertThat(settings.allocationMode()).isEqualTo("ucb");
    }

    @Test
    void allocationMode_balanced_isCaseAndSpaceInsensitive() {
        value(MarketingExperimentSettings.KEY_ALLOCATION_MODE, " Balanced ");
        assertThat(settings.isBalancedAllocation()).isTrue();
    }

    @Test
    void targetOutcomes_defaults30_andRejectsBadValues() {
        when(repo.findById(MarketingExperimentSettings.KEY_TARGET_OUTCOMES)).thenReturn(Optional.empty());
        assertThat(settings.targetOutcomesPerArm()).isEqualTo(30);
        value(MarketingExperimentSettings.KEY_TARGET_OUTCOMES, "0");
        assertThat(settings.targetOutcomesPerArm()).isEqualTo(30);
        value(MarketingExperimentSettings.KEY_TARGET_OUTCOMES, "abc");
        assertThat(settings.targetOutcomesPerArm()).isEqualTo(30);
        value(MarketingExperimentSettings.KEY_TARGET_OUTCOMES, "45");
        assertThat(settings.targetOutcomesPerArm()).isEqualTo(45);
    }

    @Test
    void epoch_parsesIsoInstant_andIsEmptyWhenMissingOrBad() {
        when(repo.findById(MarketingExperimentSettings.KEY_EPOCH)).thenReturn(Optional.empty());
        assertThat(settings.epoch()).isEmpty();
        value(MarketingExperimentSettings.KEY_EPOCH, "not-a-date");
        assertThat(settings.epoch()).isEmpty();
        value(MarketingExperimentSettings.KEY_EPOCH, "2026-12-03T01:02:03Z");
        assertThat(settings.epoch()).contains(Instant.parse("2026-12-03T01:02:03Z"));
    }
}
