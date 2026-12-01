package com.againspring.marketing;

import com.againspring.domain.ai.SystemSetting;
import com.againspring.repository.ai.SystemSettingRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;

/**
 * X account operating knobs (ritual posts, inbound replies, outbound replies).
 * Stored in {@code system_setting}. Runtime posting is gated by the enabled
 * flags — ritual/inbound/outbound/original default <b>false</b>. Persona eval
 * is not a posting switch and defaults true.
 */
@Service
@RequiredArgsConstructor
public class MarketingXOpsSettingsService {

    public static final String KEY_MORNING_TIME = "marketing.x.morning_time";
    public static final String KEY_NIGHT_TIME = "marketing.x.night_time";
    public static final String KEY_STORY_SCOOPS_PER_DAY = "marketing.x.story_scoops_per_day";
    public static final String KEY_OUTBOUND_DAILY_CAP = "marketing.x.outbound_daily_cap";
    public static final String KEY_INBOUND_DAILY_CAP = "marketing.x.inbound_daily_cap";
    public static final String KEY_INBOUND_PER_POST_CAP = "marketing.x.inbound_per_post_cap";
    public static final String KEY_HOT_MIN_REPLIES = "marketing.x.hot_min_replies";
    public static final String KEY_HOT_MAX_AGE_HOURS = "marketing.x.hot_max_age_hours";
    public static final String KEY_RITUAL_ENABLED = "marketing.x.ritual_enabled";
    public static final String KEY_INBOUND_ENABLED = "marketing.x.inbound_enabled";
    public static final String KEY_OUTBOUND_ENABLED = "marketing.x.outbound_enabled";
    public static final String KEY_PERSONA_LEARNING_ENABLED = "marketing.x.persona_learning_enabled";
    public static final String KEY_PERSONA_LEARN_AT = "marketing.x.persona_learn_at";
    public static final String KEY_PERSONA_EVAL_ENABLED = "marketing.x.persona_eval_enabled";
    public static final String KEY_ORIGINAL_POST_ENABLED = "marketing.x.original_post_enabled";
    public static final String KEY_ORIGINAL_POST_DAILY_CAP = "marketing.x.original_post_daily_cap";
    /** CSV "HH:mm" (KST). DB-only key: not part of {@link XOpsSettings}, no admin UI. */
    public static final String KEY_ORIGINAL_POST_TIMES = "marketing.x.original_post_times";
    public static final String DEFAULT_ORIGINAL_POST_TIMES = "12:30,19:30";
    /** {@code reply} | {@code profile}. DB-only key, no admin UI. */
    public static final String KEY_ORIGINAL_LINK_PLACEMENT = "marketing.x.original_link_placement";
    /** Daily original-post stats scrape. DB-only key, no admin UI. Missing row = on. */
    public static final String KEY_ORIGINAL_STATS_ENABLED = "marketing.x.original_stats_enabled";

    /** Where the story link of an original post goes. */
    public enum OriginalLinkPlacement {
        /** Link as a self-reply under the original (default). */
        REPLY,
        /** No link reply; readers reach the site through the profile link only. */
        PROFILE;

        static OriginalLinkPlacement parse(String raw) {
            return raw != null && "profile".equalsIgnoreCase(raw.trim()) ? PROFILE : REPLY;
        }
    }
    public static final String KEY_OUTBOUND_PER_TICK = "marketing.x.outbound_per_tick";
    public static final String KEY_OUTBOUND_PER_ACCOUNT_DAILY_CAP = "marketing.x.outbound_per_account_daily_cap";
    public static final String KEY_INBOUND_PER_TICK = "marketing.x.inbound_per_tick";

    public static final String DEFAULT_MORNING_TIME = "07:30";
    public static final String DEFAULT_NIGHT_TIME = "22:00";
    public static final int DEFAULT_STORY_SCOOPS_PER_DAY = 2;
    /** Empty-row fallback only. Live values live in {@code system_setting}. */
    public static final int DEFAULT_OUTBOUND_DAILY_CAP = 20;
    public static final int DEFAULT_INBOUND_DAILY_CAP = 40;
    public static final int DEFAULT_INBOUND_PER_POST_CAP = 12;
    public static final int DEFAULT_HOT_MIN_REPLIES = 3;
    public static final int DEFAULT_HOT_MAX_AGE_HOURS = 6;
    public static final String DEFAULT_PERSONA_LEARN_AT = "04:30";
    public static final boolean DEFAULT_PERSONA_EVAL_ENABLED = true;
    public static final boolean DEFAULT_ORIGINAL_POST_ENABLED = false;
    public static final int DEFAULT_ORIGINAL_POST_DAILY_CAP = 1;
    public static final int DEFAULT_OUTBOUND_PER_TICK = 1;
    public static final int DEFAULT_INBOUND_PER_TICK = 3;
    public static final int DEFAULT_OUTBOUND_PER_ACCOUNT_DAILY_CAP = 2;

    private static final DateTimeFormatter HH_MM = DateTimeFormatter.ofPattern("HH:mm");

    private final SystemSettingRepository systemSettingRepository;

    public record XOpsSettings(
        String morningTime,
        String nightTime,
        int storyScoopsPerDay,
        int outboundDailyCap,
        int inboundDailyCap,
        int inboundPerPostCap,
        int hotMinReplies,
        int hotMaxAgeHours,
        boolean ritualEnabled,
        boolean inboundEnabled,
        boolean outboundEnabled,
        boolean personaLearningEnabled,
        String personaLearnAt,
        boolean personaEvalEnabled,
        boolean originalPostEnabled,
        int originalPostDailyCap,
        int outboundPerTick,
        int inboundPerTick,
        int outboundPerAccountDailyCap
    ) {
        /** Callers that do not set the per-account cap get {@link #DEFAULT_OUTBOUND_PER_ACCOUNT_DAILY_CAP}. */
        public XOpsSettings(
            String morningTime,
            String nightTime,
            int storyScoopsPerDay,
            int outboundDailyCap,
            int inboundDailyCap,
            int inboundPerPostCap,
            int hotMinReplies,
            int hotMaxAgeHours,
            boolean ritualEnabled,
            boolean inboundEnabled,
            boolean outboundEnabled,
            boolean personaLearningEnabled,
            String personaLearnAt,
            boolean personaEvalEnabled,
            boolean originalPostEnabled,
            int originalPostDailyCap,
            int outboundPerTick,
            int inboundPerTick
        ) {
            this(
                morningTime, nightTime, storyScoopsPerDay, outboundDailyCap, inboundDailyCap,
                inboundPerPostCap, hotMinReplies, hotMaxAgeHours, ritualEnabled, inboundEnabled,
                outboundEnabled, personaLearningEnabled, personaLearnAt, personaEvalEnabled,
                originalPostEnabled, originalPostDailyCap, outboundPerTick, inboundPerTick,
                DEFAULT_OUTBOUND_PER_ACCOUNT_DAILY_CAP);
        }

        /** Callers that do not yet set per-tick knobs get 1 outbound / 3 inbound. */
        public XOpsSettings(
            String morningTime,
            String nightTime,
            int storyScoopsPerDay,
            int outboundDailyCap,
            int inboundDailyCap,
            int inboundPerPostCap,
            int hotMinReplies,
            int hotMaxAgeHours,
            boolean ritualEnabled,
            boolean inboundEnabled,
            boolean outboundEnabled,
            boolean personaLearningEnabled,
            String personaLearnAt,
            boolean personaEvalEnabled,
            boolean originalPostEnabled,
            int originalPostDailyCap
        ) {
            this(
                morningTime, nightTime, storyScoopsPerDay, outboundDailyCap, inboundDailyCap,
                inboundPerPostCap, hotMinReplies, hotMaxAgeHours, ritualEnabled, inboundEnabled,
                outboundEnabled, personaLearningEnabled, personaLearnAt, personaEvalEnabled,
                originalPostEnabled, originalPostDailyCap,
                DEFAULT_OUTBOUND_PER_TICK, DEFAULT_INBOUND_PER_TICK,
                DEFAULT_OUTBOUND_PER_ACCOUNT_DAILY_CAP);
        }

        /** Callers that do not yet set eval/original knobs get eval on, original off, cap 1. */
        public XOpsSettings(
            String morningTime,
            String nightTime,
            int storyScoopsPerDay,
            int outboundDailyCap,
            int inboundDailyCap,
            int inboundPerPostCap,
            int hotMinReplies,
            int hotMaxAgeHours,
            boolean ritualEnabled,
            boolean inboundEnabled,
            boolean outboundEnabled,
            boolean personaLearningEnabled,
            String personaLearnAt
        ) {
            this(
                morningTime, nightTime, storyScoopsPerDay, outboundDailyCap, inboundDailyCap,
                inboundPerPostCap, hotMinReplies, hotMaxAgeHours, ritualEnabled, inboundEnabled,
                outboundEnabled, personaLearningEnabled, personaLearnAt,
                DEFAULT_PERSONA_EVAL_ENABLED, DEFAULT_ORIGINAL_POST_ENABLED,
                DEFAULT_ORIGINAL_POST_DAILY_CAP);
        }
    }

    @Transactional(readOnly = true)
    public XOpsSettings get() {
        return new XOpsSettings(
            readTime(KEY_MORNING_TIME, DEFAULT_MORNING_TIME),
            readTime(KEY_NIGHT_TIME, DEFAULT_NIGHT_TIME),
            readInt(KEY_STORY_SCOOPS_PER_DAY, DEFAULT_STORY_SCOOPS_PER_DAY, 0, 10),
            readInt(KEY_OUTBOUND_DAILY_CAP, DEFAULT_OUTBOUND_DAILY_CAP, 0, 300),
            readInt(KEY_INBOUND_DAILY_CAP, DEFAULT_INBOUND_DAILY_CAP, 0, 200),
            readInt(KEY_INBOUND_PER_POST_CAP, DEFAULT_INBOUND_PER_POST_CAP, 0, 50),
            readInt(KEY_HOT_MIN_REPLIES, DEFAULT_HOT_MIN_REPLIES, 0, 50),
            readInt(KEY_HOT_MAX_AGE_HOURS, DEFAULT_HOT_MAX_AGE_HOURS, 1, 48),
            readBool(KEY_RITUAL_ENABLED, false),
            readBool(KEY_INBOUND_ENABLED, false),
            readBool(KEY_OUTBOUND_ENABLED, false),
            readBool(KEY_PERSONA_LEARNING_ENABLED, true),
            readTime(KEY_PERSONA_LEARN_AT, DEFAULT_PERSONA_LEARN_AT),
            readBool(KEY_PERSONA_EVAL_ENABLED, DEFAULT_PERSONA_EVAL_ENABLED),
            readBool(KEY_ORIGINAL_POST_ENABLED, DEFAULT_ORIGINAL_POST_ENABLED),
            readInt(KEY_ORIGINAL_POST_DAILY_CAP, DEFAULT_ORIGINAL_POST_DAILY_CAP, 0, 5),
            readInt(KEY_OUTBOUND_PER_TICK, DEFAULT_OUTBOUND_PER_TICK, 1, 10),
            readInt(KEY_INBOUND_PER_TICK, DEFAULT_INBOUND_PER_TICK, 1, 10),
            readInt(KEY_OUTBOUND_PER_ACCOUNT_DAILY_CAP, DEFAULT_OUTBOUND_PER_ACCOUNT_DAILY_CAP, 1, 10)
        );
    }

    /**
     * Original-post slots (KST), sorted and de-duplicated. Invalid tokens are dropped;
     * an empty/invalid value falls back to {@link #DEFAULT_ORIGINAL_POST_TIMES}.
     */
    @Transactional(readOnly = true)
    public java.util.List<LocalTime> originalPostTimes() {
        java.util.List<LocalTime> parsed = parseTimesCsv(systemSettingRepository
            .findById(KEY_ORIGINAL_POST_TIMES)
            .map(SystemSetting::getSettingValue)
            .orElse(null));
        return parsed.isEmpty() ? parseTimesCsv(DEFAULT_ORIGINAL_POST_TIMES) : parsed;
    }

    /** Unknown / missing value falls back to {@link OriginalLinkPlacement#REPLY}. */
    @Transactional(readOnly = true)
    public OriginalLinkPlacement originalLinkPlacement() {
        return OriginalLinkPlacement.parse(systemSettingRepository
            .findById(KEY_ORIGINAL_LINK_PLACEMENT)
            .map(SystemSetting::getSettingValue)
            .orElse(null));
    }

    /**
     * X 원글 지표 수집(ASM Playwright로 X를 실제로 연다) 스위치. 행이 없으면 꺼짐 —
     * 운영자가 켜기로 결정할 때까지 보류(2026-12-01). 켜기: {@code system_setting}에
     * {@code marketing.x.original_stats_enabled=true} 행 추가.
     */
    @Transactional(readOnly = true)
    public boolean originalStatsEnabled() {
        return readBool(KEY_ORIGINAL_STATS_ENABLED, false);
    }

    static java.util.List<LocalTime> parseTimesCsv(String csv) {
        if (csv == null || csv.isBlank()) {
            return java.util.List.of();
        }
        java.util.TreeSet<LocalTime> out = new java.util.TreeSet<>();
        for (String tok : csv.split(",")) {
            String t = tok.trim();
            if (t.isEmpty()) {
                continue;
            }
            try {
                out.add(LocalTime.parse(normalizeHhMm(t), HH_MM));
            } catch (RuntimeException e) {
                // drop invalid token
            }
        }
        return java.util.List.copyOf(out);
    }

    @Transactional
    public XOpsSettings update(XOpsSettings incoming, String updatedBy) {
        validate(incoming);
        Instant now = Instant.now();
        String by = updatedBy != null && !updatedBy.isBlank() ? updatedBy : "admin";
        saveSetting(KEY_MORNING_TIME, normalizeHhMm(incoming.morningTime()), now, by);
        saveSetting(KEY_NIGHT_TIME, normalizeHhMm(incoming.nightTime()), now, by);
        saveSetting(KEY_STORY_SCOOPS_PER_DAY, String.valueOf(incoming.storyScoopsPerDay()), now, by);
        saveSetting(KEY_OUTBOUND_DAILY_CAP, String.valueOf(incoming.outboundDailyCap()), now, by);
        saveSetting(KEY_INBOUND_DAILY_CAP, String.valueOf(incoming.inboundDailyCap()), now, by);
        saveSetting(KEY_INBOUND_PER_POST_CAP, String.valueOf(incoming.inboundPerPostCap()), now, by);
        saveSetting(KEY_HOT_MIN_REPLIES, String.valueOf(incoming.hotMinReplies()), now, by);
        saveSetting(KEY_HOT_MAX_AGE_HOURS, String.valueOf(incoming.hotMaxAgeHours()), now, by);
        saveSetting(KEY_RITUAL_ENABLED, String.valueOf(incoming.ritualEnabled()), now, by);
        saveSetting(KEY_INBOUND_ENABLED, String.valueOf(incoming.inboundEnabled()), now, by);
        saveSetting(KEY_OUTBOUND_ENABLED, String.valueOf(incoming.outboundEnabled()), now, by);
        saveSetting(KEY_PERSONA_LEARNING_ENABLED, String.valueOf(incoming.personaLearningEnabled()), now, by);
        saveSetting(KEY_PERSONA_LEARN_AT, normalizeHhMm(incoming.personaLearnAt()), now, by);
        saveSetting(KEY_PERSONA_EVAL_ENABLED, String.valueOf(incoming.personaEvalEnabled()), now, by);
        saveSetting(KEY_ORIGINAL_POST_ENABLED, String.valueOf(incoming.originalPostEnabled()), now, by);
        saveSetting(KEY_ORIGINAL_POST_DAILY_CAP, String.valueOf(incoming.originalPostDailyCap()), now, by);
        saveSetting(KEY_OUTBOUND_PER_TICK, String.valueOf(incoming.outboundPerTick()), now, by);
        saveSetting(KEY_INBOUND_PER_TICK, String.valueOf(incoming.inboundPerTick()), now, by);
        saveSetting(KEY_OUTBOUND_PER_ACCOUNT_DAILY_CAP,
            String.valueOf(incoming.outboundPerAccountDailyCap()), now, by);
        return get();
    }

    static void validate(XOpsSettings s) {
        requireHhMm("morningTime", s.morningTime());
        requireHhMm("nightTime", s.nightTime());
        requireRange("storyScoopsPerDay", s.storyScoopsPerDay(), 0, 10);
        requireRange("outboundDailyCap", s.outboundDailyCap(), 0, 300);
        requireRange("inboundDailyCap", s.inboundDailyCap(), 0, 200);
        requireRange("inboundPerPostCap", s.inboundPerPostCap(), 0, 50);
        requireRange("hotMinReplies", s.hotMinReplies(), 0, 50);
        requireRange("hotMaxAgeHours", s.hotMaxAgeHours(), 1, 48);
        requireHhMm("personaLearnAt", s.personaLearnAt());
        requireRange("originalPostDailyCap", s.originalPostDailyCap(), 0, 5);
        requireRange("outboundPerTick", s.outboundPerTick(), 1, 10);
        requireRange("inboundPerTick", s.inboundPerTick(), 1, 10);
        requireRange("outboundPerAccountDailyCap", s.outboundPerAccountDailyCap(), 1, 10);
    }

    private static String normalizeHhMm(String raw) {
        String t = raw.trim();
        if (t.length() >= 8 && t.charAt(2) == ':' && t.charAt(5) == ':') {
            t = t.substring(0, 5);
        }
        return t;
    }

    private static void requireHhMm(String name, String raw) {
        if (raw == null || raw.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, name + " is required (HH:mm)");
        }
        try {
            LocalTime.parse(normalizeHhMm(raw), HH_MM);
        } catch (DateTimeParseException | IndexOutOfBoundsException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                name + " must be HH:mm (24h), got: " + raw);
        }
    }

    private static void requireRange(String name, int value, int min, int max) {
        if (value < min || value > max) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                name + " must be between " + min + " and " + max);
        }
    }

    private String readTime(String key, String defaultValue) {
        return systemSettingRepository.findById(key)
            .map(SystemSetting::getSettingValue)
            .filter(v -> v != null && !v.isBlank())
            .map(String::trim)
            .map(v -> {
                try {
                    return normalizeHhMm(v);
                } catch (IndexOutOfBoundsException e) {
                    return v;
                }
            })
            .filter(v -> {
                try {
                    LocalTime.parse(v, HH_MM);
                    return true;
                } catch (DateTimeParseException e) {
                    return false;
                }
            })
            .orElse(defaultValue);
    }

    private int readInt(String key, int defaultValue, int min, int max) {
        return systemSettingRepository.findById(key)
            .map(SystemSetting::getSettingValue)
            .map(raw -> {
                try {
                    int parsed = Integer.parseInt(raw.trim());
                    if (parsed < min || parsed > max) {
                        return defaultValue;
                    }
                    return parsed;
                } catch (Exception e) {
                    return defaultValue;
                }
            })
            .orElse(defaultValue);
    }

    private boolean readBool(String key, boolean defaultValue) {
        return systemSettingRepository.findById(key)
            .map(SystemSetting::getSettingValue)
            .map(raw -> {
                if (raw == null) {
                    return defaultValue;
                }
                String t = raw.trim();
                if ("true".equalsIgnoreCase(t) || "1".equals(t) || "on".equalsIgnoreCase(t)) {
                    return true;
                }
                if ("false".equalsIgnoreCase(t) || "0".equals(t) || "off".equalsIgnoreCase(t)) {
                    return false;
                }
                return defaultValue;
            })
            .orElse(defaultValue);
    }

    private void saveSetting(String key, String value, Instant now, String updatedBy) {
        SystemSetting setting = systemSettingRepository.findById(key).orElseGet(() ->
            SystemSetting.builder().settingKey(key).build());
        setting.setSettingValue(value);
        setting.setUpdatedAt(now);
        setting.setUpdatedBy(updatedBy);
        systemSettingRepository.save(setting);
    }
}
