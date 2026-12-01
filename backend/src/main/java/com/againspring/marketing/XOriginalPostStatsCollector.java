package com.againspring.marketing;

import com.againspring.domain.marketing.XOpsAction;
import com.againspring.domain.marketing.XOriginalPostStats;
import com.againspring.repository.marketing.XOpsActionRepository;
import com.againspring.repository.marketing.XOriginalPostStatsRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Collects impressions / engagement / link clicks of X story-scoop originals from ASM
 * ({@code POST /api/v1/stats/x-posts}, Playwright session scrape) into
 * {@code x_original_post_stats}.
 *
 * <p>Originals are posted straight through {@code AsmClient.publishX}, so they have no
 * {@code marketing_job} and the job-based {@link MarketingPlatformStatsCollector} never sees them.
 *
 * <p>Load on the X session is kept small on purpose: only originals between
 * {@link #MIN_AGE_HOURS} and {@link #DEFAULT_LOOKBACK_DAYS} old are read (about three snapshots
 * per post: ~1, ~2, ~3 days), {@link #BATCH_SIZE} per ASM call, and a login wall or an ASM
 * failure stops the run instead of retrying.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class XOriginalPostStatsCollector {

    static final int DEFAULT_LOOKBACK_DAYS = 3;
    /** Younger posts are skipped: their numbers are still moving and each read costs page loads. */
    static final int MIN_AGE_HOURS = 20;
    static final int DEFAULT_LIMIT = 16;
    static final int MAX_LIMIT = 40;
    /** ASM accepts 10; 4 keeps one call well under the stats request timeout. */
    static final int BATCH_SIZE = 4;

    private final AsmClient asmClient;
    private final AsmProperties asmProperties;
    private final MarketingXOpsSettingsService settingsService;
    private final XOpsActionRepository actionRepository;
    private final XOriginalPostStatsRepository statsRepository;
    private final XOpsActionLedger ledger;
    private final ObjectMapper objectMapper;

    public record CollectSummary(int requested, int stored, int partial, int errors, String stoppedBy) {
        static CollectSummary skipped(String why) {
            return new CollectSummary(0, 0, 0, 0, why);
        }
    }

    /** Daily run. Off unless {@code marketing.x.original_stats_enabled=true} (missing row = off). */
    public CollectSummary collectScheduled(Instant now) {
        return collect(DEFAULT_LOOKBACK_DAYS, MIN_AGE_HOURS, DEFAULT_LIMIT, now);
    }

    /**
     * Never calls ASM when ASM is disabled: dev shares the single ASM instance and the real X
     * account with prod, so a dev run would scrape for real.
     */
    public CollectSummary collect(int lookbackDays, int minAgeHours, int limit, Instant now) {
        // 기본 꺼짐(행 없음 = OFF). 정기·수동 수집 모두 이 스위치를 따른다.
        if (!settingsService.originalStatsEnabled()) {
            return CollectSummary.skipped("SETTING_OFF");
        }
        if (!asmProperties.isEnabled()) {
            return CollectSummary.skipped("ASM_DISABLED");
        }
        int days = Math.max(1, Math.min(lookbackDays, 28));
        int cap = Math.max(1, Math.min(limit, MAX_LIMIT));
        Instant since = now.minus(days, ChronoUnit.DAYS);
        Instant until = now.minus(Math.max(0, minAgeHours), ChronoUnit.HOURS);
        if (!until.isAfter(since)) {
            return CollectSummary.skipped("EMPTY_WINDOW");
        }
        List<XOpsAction> targets = new ArrayList<>();
        List<XOpsAction> posted = actionRepository
            .findByKindAndStatusAndCreatedAtGreaterThanEqualAndCreatedAtLessThanOrderByCreatedAtAsc(
                XOpsAction.Kind.ORIGINAL, XOpsAction.Status.POSTED, since, until);
        // Newest first: when the cap bites, the freshest posts keep their daily snapshot.
        for (int i = posted.size() - 1; i >= 0 && targets.size() < cap; i--) {
            XOpsAction a = posted.get(i);
            if (isNumeric(a.getPostedTweetId()) && a.getParentTweetId() != null
                && !a.getParentTweetId().isBlank()) {
                targets.add(a);
            }
        }

        int stored = 0;
        int partial = 0;
        int errors = 0;
        String stoppedBy = null;
        for (int from = 0; from < targets.size() && stoppedBy == null; from += BATCH_SIZE) {
            List<XOpsAction> batch = targets.subList(from, Math.min(from + BATCH_SIZE, targets.size()));
            JsonNode response;
            try {
                response = asmClient.collectXPostStats(requestBody(batch));
            } catch (Exception e) {
                log.warn("[x-original-stats] ASM call failed, stopping run: {}", e.getMessage());
                errors += batch.size();
                stoppedBy = "ASM_ERROR";
                break;
            }
            Map<String, JsonNode> byTweet = new HashMap<>();
            JsonNode results = response != null ? response.get("results") : null;
            if (results != null && results.isArray()) {
                for (JsonNode row : results) {
                    String id = text(row, "tweet_id");
                    if (id != null) {
                        byTweet.put(id, row);
                    }
                }
            }
            for (XOpsAction action : batch) {
                JsonNode row = byTweet.get(action.getPostedTweetId());
                if (row == null) {
                    errors++;
                    continue;
                }
                XOriginalPostStats saved = persist(action, row);
                stored++;
                if (Boolean.TRUE.equals(saved.getPartial())) {
                    partial++;
                }
                if (isSessionError(saved.getErrorMessage())) {
                    stoppedBy = "X_SESSION_EXPIRED";
                }
            }
        }
        CollectSummary summary = new CollectSummary(targets.size(), stored, partial, errors, stoppedBy);
        log.info("[x-original-stats] collect: {}", summary);
        return summary;
    }

    private ObjectNode requestBody(List<XOpsAction> batch) {
        ObjectNode body = objectMapper.createObjectNode();
        ArrayNode posts = body.putArray("posts");
        for (XOpsAction a : batch) {
            ObjectNode p = posts.addObject();
            p.put("tweet_id", a.getPostedTweetId());
            if (isNumeric(a.getLinkTweetId())) {
                p.put("link_tweet_id", a.getLinkTweetId());
            }
            // PROFILE originals have no link reply to look for.
            p.put("want_link", !"PROFILE".equals(a.getLinkPlacement()));
        }
        body.put("analytics", true);
        return body;
    }

    private XOriginalPostStats persist(XOpsAction action, JsonNode row) {
        JsonNode link = row.get("link");
        boolean hasLink = link != null && link.isObject();
        String linkTweetId = hasLink ? text(link, "tweet_id") : null;
        String err = joinErrors(text(row, "error"), hasLink ? text(link, "error") : null);

        XOriginalPostStats saved = statsRepository.save(XOriginalPostStats.builder()
            .actionId(action.getId())
            .postId(action.getParentTweetId())
            .tweetId(action.getPostedTweetId())
            .linkTweetId(linkTweetId != null ? linkTweetId : action.getLinkTweetId())
            .collectedAt(parseInstant(text(row, "collected_at")))
            .metricsJson(json(row.get("metrics")))
            .linkMetricsJson(hasLink ? json(link.get("metrics")) : null)
            .partial(row.path("partial").asBoolean(true))
            .errorMessage(truncate(err, 500))
            .build());

        // Rows posted before V136 have no reply id; keep the one ASM found on the status page.
        if (linkTweetId != null && !isNumeric(action.getLinkTweetId())) {
            try {
                ledger.recordOriginalLink(action.getPostedTweetId(), action.getLinkPlacement(), linkTweetId);
            } catch (Exception e) {
                log.debug("[x-original-stats] link id backfill failed action={}: {}", action.getId(), e.getMessage());
            }
        }
        return saved;
    }

    private String json(JsonNode node) {
        try {
            return node != null && node.isObject() ? objectMapper.writeValueAsString(node) : "{}";
        } catch (Exception e) {
            return "{}";
        }
    }

    static boolean isSessionError(String err) {
        return err != null && err.toLowerCase(java.util.Locale.ROOT).contains("login wall");
    }

    static boolean isNumeric(String s) {
        if (s == null || s.isEmpty()) {
            return false;
        }
        for (int i = 0; i < s.length(); i++) {
            if (s.charAt(i) < '0' || s.charAt(i) > '9') {
                return false;
            }
        }
        return true;
    }

    private static String joinErrors(String main, String link) {
        if (link == null) {
            return main;
        }
        String tagged = "link: " + link;
        return main == null ? tagged : main + "; " + tagged;
    }

    private static String text(JsonNode node, String field) {
        JsonNode v = node != null ? node.get(field) : null;
        if (v == null || v.isNull()) {
            return null;
        }
        String s = v.asText();
        return s == null || s.isBlank() ? null : s;
    }

    private static Instant parseInstant(String raw) {
        try {
            return raw != null ? Instant.parse(raw) : Instant.now();
        } catch (Exception e) {
            return Instant.now();
        }
    }

    private static String truncate(String s, int max) {
        return s == null || s.length() <= max ? s : s.substring(0, max);
    }
}
