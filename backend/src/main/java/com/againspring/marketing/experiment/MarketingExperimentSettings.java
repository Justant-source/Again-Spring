package com.againspring.marketing.experiment;

import com.againspring.domain.ai.SystemSetting;
import com.againspring.repository.ai.SystemSettingRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Locale;
import java.util.Optional;

/** 포맷 실험 system_setting 읽기·쓰기. 기본값은 전부 꺼짐. */
@Component
@RequiredArgsConstructor
public class MarketingExperimentSettings {

    public static final String KEY_ENABLED = "marketing.experiment.enabled";
    public static final String KEY_TOPIC_BIAS = "marketing.experiment.topic_bias_enabled";
    public static final String KEY_MIN_SAMPLES = "marketing.experiment.min_samples";
    public static final int DEFAULT_MIN_SAMPLES = 8;
    /** arm 배정 방식: {@code ucb}(기본, 설계 §2.3) | {@code balanced}(§2.7 균등 무작위). */
    public static final String KEY_ALLOCATION_MODE = "marketing.experiment.allocation_mode";
    /** 사전 등록한 판정 표본 수(arm·플랫폼당 SCORED outcome). */
    public static final String KEY_TARGET_OUTCOMES = "marketing.experiment.target_outcomes_per_arm";
    /** 현재 실험 단계의 시작 시각(ISO-8601 UTC). 이 시각 이후 배정·outcome만 균형·판정에 쓴다. */
    public static final String KEY_EPOCH = "marketing.experiment.epoch";
    public static final String MODE_UCB = "ucb";
    public static final String MODE_BALANCED = "balanced";
    public static final int DEFAULT_TARGET_OUTCOMES = 30;

    private final SystemSettingRepository repo;

    public boolean isEnabled() {
        return readBool(KEY_ENABLED);
    }

    public boolean isTopicBiasEnabled() {
        return readBool(KEY_TOPIC_BIAS);
    }

    public int minSamples() {
        return repo.findById(KEY_MIN_SAMPLES)
            .map(SystemSetting::getSettingValue)
            .map(raw -> {
                try {
                    int v = (int) Math.round(Double.parseDouble(raw.trim()));
                    return v < 1 ? DEFAULT_MIN_SAMPLES : v;
                } catch (Exception e) {
                    return DEFAULT_MIN_SAMPLES;
                }
            })
            .orElse(DEFAULT_MIN_SAMPLES);
    }

    /** 키가 없거나 모르는 값이면 {@code ucb} — 설정을 넣기 전 동작과 같다. */
    public String allocationMode() {
        return repo.findById(KEY_ALLOCATION_MODE)
            .map(SystemSetting::getSettingValue)
            .map(raw -> raw == null ? "" : raw.trim().toLowerCase(Locale.ROOT))
            .filter(MODE_BALANCED::equals)
            .orElse(MODE_UCB);
    }

    public boolean isBalancedAllocation() {
        return MODE_BALANCED.equals(allocationMode());
    }

    public int targetOutcomesPerArm() {
        return repo.findById(KEY_TARGET_OUTCOMES)
            .map(SystemSetting::getSettingValue)
            .map(raw -> {
                try {
                    int v = (int) Math.round(Double.parseDouble(raw.trim()));
                    return v < 1 ? DEFAULT_TARGET_OUTCOMES : v;
                } catch (Exception e) {
                    return DEFAULT_TARGET_OUTCOMES;
                }
            })
            .orElse(DEFAULT_TARGET_OUTCOMES);
    }

    /** 단계 시작 시각. 키가 없거나 해석할 수 없으면 empty(호출 쪽이 기본 기간 창을 쓴다). */
    public Optional<Instant> epoch() {
        return repo.findById(KEY_EPOCH)
            .map(SystemSetting::getSettingValue)
            .flatMap(raw -> {
                try {
                    return Optional.of(Instant.parse(raw.trim()));
                } catch (Exception e) {
                    return Optional.empty();
                }
            });
    }

    @Transactional
    public void setEnabled(boolean v) {
        save(KEY_ENABLED, v);
    }

    @Transactional
    public void setTopicBiasEnabled(boolean v) {
        save(KEY_TOPIC_BIAS, v);
    }

    private boolean readBool(String key) {
        return repo.findById(key)
            .map(SystemSetting::getSettingValue)
            .map(raw -> {
                if (raw == null) {
                    return false;
                }
                String v = raw.trim().toLowerCase(Locale.ROOT);
                return "true".equals(v) || "1".equals(v) || "yes".equals(v) || "on".equals(v);
            })
            .orElse(false);
    }

    private void save(String key, boolean value) {
        SystemSetting s = repo.findById(key).orElseGet(() -> SystemSetting.builder().settingKey(key).build());
        s.setSettingValue(value ? "true" : "false");
        s.setUpdatedAt(Instant.now());
        s.setUpdatedBy("marketing.experiment");
        repo.save(s);
    }
}
