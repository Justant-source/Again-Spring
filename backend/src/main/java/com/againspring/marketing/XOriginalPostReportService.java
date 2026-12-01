package com.againspring.marketing;

import com.againspring.domain.marketing.XOpsAction;
import com.againspring.domain.marketing.XOriginalPostStats;
import com.againspring.repository.marketing.XOpsActionRepository;
import com.againspring.repository.marketing.XOriginalPostStatsRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * X story-scoop originals: per-post impressions → link clicks → real-human visits, and the same
 * numbers rolled up into fixed windows (default 14 days) so link placement and posts-per-day
 * can be compared window against window.
 *
 * <p>Attribution:
 * <ul>
 *   <li>Self-reply link visits: {@code utm_campaign=story_scoop}; the story is the
 *       {@code utm_content} prefix ({@code {postId}_reply}, or {@code {postId}_master} before
 *       2026-12-01). Visits belong to the post, and through it to the post's window, even when
 *       the click comes after the window ends.</li>
 *   <li>Profile link visits cannot be tied to one post. They are counted per window by visit
 *       time: {@code utm_campaign=x_profile}, or (while the profile URL has no UTM) no UTM +
 *       path {@code /} + {@code t.co} referrer.</li>
 *   <li>Human = {@code is_bot = 0} and {@code visitor_class LIKE 'HUMAN%'}, as classified at
 *       write time. This service adds no bot rule of its own.</li>
 * </ul>
 *
 * <p>A metric that was never collected is {@code null}, not 0.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class XOriginalPostReportService {

    static final ZoneId KST = ZoneId.of("Asia/Seoul");
    static final String HUMAN_PREDICATE = "is_bot = 0 AND visitor_class LIKE 'HUMAN%'";
    static final String PLACEMENT_REPLY = "REPLY";

    private final XOpsActionRepository actionRepository;
    private final XOriginalPostStatsRepository statsRepository;
    private final JdbcTemplate jdbcTemplate;
    private final ObjectMapper objectMapper;

    public record PostRow(
        long actionId,
        String postedAt,
        String postedDateKst,
        String postId,
        String title,
        String tweetId,
        String tweetUrl,
        String placement,
        String linkTweetId,
        Long impressions,
        Long likes,
        Long replies,
        Long reposts,
        Long profileVisits,
        Long linkImpressions,
        Long linkClicks,
        String collectedAt,
        /** All {@code story_scoop} page views for this story, bots included. */
        long landingHits,
        long humanVisits,
        long humanVisitors
    ) {}

    public record WindowRow(
        String startKst,
        /** Exclusive. */
        String endKst,
        /** REPLY / PROFILE / MIXED / (none). */
        String placement,
        int originals,
        int activeDays,
        double originalsPerActiveDay,
        /** Originals that have an impressions snapshot. */
        int measured,
        Long impressions,
        Long medianImpressions,
        /** Originals whose link reply has a link-click number. */
        int linkClicksMeasured,
        Long linkClicks,
        /** Sum over this window's originals of distinct human visitors per story. */
        long scoopHumanVisitors,
        /** Distinct human visitors through the profile link during the window. */
        long profileHumanVisitors,
        Double humansPerOriginal,
        Double humansPer1kImpressions
    ) {}

    public record ReportDto(
        int windowDays,
        List<WindowRow> windows,
        List<PostRow> posts,
        String profileUrl
    ) {}

    /** Mutable holder of the latest usable numbers for one original. */
    static final class Latest {
        Long impressions, likes, replies, reposts, profileVisits, linkImpressions, linkClicks;
        Instant collectedAt;
    }

    record Visits(long hits, long humanVisits, long humanVisitors) {
        static final Visits NONE = new Visits(0, 0, 0);

        Visits plus(Visits o) {
            return new Visits(hits + o.hits, humanVisits + o.humanVisits, humanVisitors + o.humanVisitors);
        }
    }

    public ReportDto report(int windowDays, int windows, Instant now) {
        int days = Math.max(1, Math.min(windowDays, 28));
        int count = Math.max(1, Math.min(windows, 6));
        LocalDate endDay = now.atZone(KST).toLocalDate().plusDays(1);
        Instant end = endDay.atStartOfDay(KST).toInstant();
        Instant start = endDay.minusDays((long) days * count).atStartOfDay(KST).toInstant();

        List<XOpsAction> originals = actionRepository
            .findByKindAndStatusAndCreatedAtGreaterThanEqualAndCreatedAtLessThanOrderByCreatedAtAsc(
                XOpsAction.Kind.ORIGINAL, XOpsAction.Status.POSTED, start, end);

        Map<Long, Latest> latest = latestByAction(originals);
        Map<String, Visits> visits = scoopVisitsByPost(start);
        Map<String, String> titles = titles(originals);

        List<PostRow> posts = new ArrayList<>();
        for (XOpsAction a : originals) {
            posts.add(toPostRow(a, latest.get(a.getId()), visits, titles));
        }

        List<WindowRow> windowRows = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            LocalDate wEnd = endDay.minusDays((long) days * i);
            LocalDate wStart = wEnd.minusDays(days);
            List<PostRow> inWindow = new ArrayList<>();
            for (PostRow p : posts) {
                LocalDate d = LocalDate.parse(p.postedDateKst());
                if (!d.isBefore(wStart) && d.isBefore(wEnd)) {
                    inWindow.add(p);
                }
            }
            long profile = profileHumanVisitors(
                wStart.atStartOfDay(KST).toInstant(), wEnd.atStartOfDay(KST).toInstant());
            windowRows.add(summarize(wStart.toString(), wEnd.toString(), inWindow, profile));
        }
        Collections.reverse(posts);
        return new ReportDto(days, windowRows, posts, MarketingUtmUrls.xProfileUrl());
    }

    // ── aggregation (pure) ──

    static WindowRow summarize(String start, String end, List<PostRow> posts, long profileHumans) {
        java.util.Set<String> placements = new java.util.TreeSet<>();
        java.util.Set<String> activeDays = new java.util.HashSet<>();
        List<Long> impressions = new ArrayList<>();
        long impressionSum = 0;
        long clickSum = 0;
        int clickMeasured = 0;
        long scoopHumans = 0;
        for (PostRow p : posts) {
            placements.add(p.placement());
            activeDays.add(p.postedDateKst());
            if (p.impressions() != null) {
                impressions.add(p.impressions());
                impressionSum += p.impressions();
            }
            if (p.linkClicks() != null) {
                clickMeasured++;
                clickSum += p.linkClicks();
            }
            scoopHumans += p.humanVisitors();
        }
        int n = posts.size();
        String placement = placements.isEmpty() ? "(none)"
            : placements.size() == 1 ? placements.iterator().next() : "MIXED";
        long humans = scoopHumans + profileHumans;
        return new WindowRow(
            start, end, placement, n, activeDays.size(),
            activeDays.isEmpty() ? 0.0 : round2((double) n / activeDays.size()),
            impressions.size(),
            impressions.isEmpty() ? null : impressionSum,
            median(impressions),
            clickMeasured,
            clickMeasured == 0 ? null : clickSum,
            scoopHumans,
            profileHumans,
            n == 0 ? null : round2((double) humans / n),
            impressions.isEmpty() || impressionSum == 0 ? null : round2(humans * 1000.0 / impressionSum));
    }

    static Long median(List<Long> values) {
        if (values == null || values.isEmpty()) {
            return null;
        }
        List<Long> sorted = new ArrayList<>(values);
        Collections.sort(sorted);
        int mid = sorted.size() / 2;
        return sorted.size() % 2 == 1 ? sorted.get(mid) : Math.round((sorted.get(mid - 1) + sorted.get(mid)) / 2.0);
    }

    /** {@code post_abc_reply} → {@code post_abc}; null when there is no {@code _tag} suffix. */
    static String postIdOfContent(String utmContent) {
        if (utmContent == null) {
            return null;
        }
        int cut = utmContent.lastIndexOf('_');
        return cut > 0 ? utmContent.substring(0, cut) : null;
    }

    static String placementOf(XOpsAction a) {
        String p = a.getLinkPlacement();
        // Rows before V136 were all link self-replies (the only behaviour since 2026-11-21).
        return p == null || p.isBlank() ? PLACEMENT_REPLY : p;
    }

    /** Fold snapshots (oldest first): a later row wins only for the numbers it actually has. */
    static void fold(Latest into, JsonNode metrics, JsonNode linkMetrics, Instant collectedAt) {
        Long impressions = firstNumber(metrics, "impressions", "views");
        if (impressions != null) {
            into.impressions = impressions;
            into.collectedAt = collectedAt;
            into.likes = coalesce(firstNumber(metrics, "likes"), into.likes);
            into.replies = coalesce(firstNumber(metrics, "replies"), into.replies);
            into.reposts = coalesce(firstNumber(metrics, "reposts"), into.reposts);
        }
        into.profileVisits = coalesce(firstNumber(metrics, "profile_visits"), into.profileVisits);
        into.linkImpressions = coalesce(firstNumber(linkMetrics, "impressions", "views"), into.linkImpressions);
        into.linkClicks = coalesce(firstNumber(linkMetrics, "link_clicks"), into.linkClicks);
    }

    private static Long coalesce(Long a, Long b) {
        return a != null ? a : b;
    }

    private static Long firstNumber(JsonNode n, String... keys) {
        if (n == null) {
            return null;
        }
        for (String k : keys) {
            JsonNode v = n.get(k);
            if (v != null && v.isNumber()) {
                return v.asLong();
            }
        }
        return null;
    }

    private static double round2(double v) {
        return Math.round(v * 100.0) / 100.0;
    }

    // ── loading ──

    private PostRow toPostRow(XOpsAction a, Latest l, Map<String, Visits> visits, Map<String, String> titles) {
        Latest m = l != null ? l : new Latest();
        String postId = a.getParentTweetId();
        Visits v = postId != null ? visits.getOrDefault(postId, Visits.NONE) : Visits.NONE;
        return new PostRow(
            a.getId(),
            a.getCreatedAt().toString(),
            a.getCreatedAt().atZone(KST).toLocalDate().toString(),
            postId,
            postId != null ? titles.get(postId) : null,
            a.getPostedTweetId(),
            a.getPostedTweetId() != null ? "https://x.com/i/web/status/" + a.getPostedTweetId() : null,
            placementOf(a),
            a.getLinkTweetId(),
            m.impressions, m.likes, m.replies, m.reposts, m.profileVisits,
            m.linkImpressions, m.linkClicks,
            m.collectedAt != null ? m.collectedAt.toString() : null,
            v.hits(), v.humanVisits(), v.humanVisitors());
    }

    private Map<Long, Latest> latestByAction(List<XOpsAction> originals) {
        Map<Long, Latest> out = new HashMap<>();
        if (originals.isEmpty()) {
            return out;
        }
        List<Long> ids = originals.stream().map(XOpsAction::getId).toList();
        for (XOriginalPostStats row : statsRepository.findByActionIdInOrderByCollectedAtAsc(ids)) {
            fold(out.computeIfAbsent(row.getActionId(), k -> new Latest()),
                parse(row.getMetricsJson()), parse(row.getLinkMetricsJson()), row.getCollectedAt());
        }
        return out;
    }

    private JsonNode parse(String json) {
        if (json == null || json.isBlank()) {
            return null;
        }
        try {
            return objectMapper.readTree(json);
        } catch (Exception e) {
            return null;
        }
    }

    private Map<String, Visits> scoopVisitsByPost(Instant since) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
            "SELECT utm_content, COUNT(*) AS hits, "
                + "SUM(CASE WHEN " + HUMAN_PREDICATE + " THEN 1 ELSE 0 END) AS human_visits, "
                + "COUNT(DISTINCT CASE WHEN " + HUMAN_PREDICATE + " THEN visitor_key END) AS human_visitors "
                + "FROM visit_events WHERE utm_campaign = ? AND occurred_at >= ? GROUP BY utm_content",
            MarketingUtmUrls.CAMPAIGN_STORY_SCOOP, Timestamp.from(since));
        Map<String, Visits> out = new HashMap<>();
        for (Map<String, Object> row : rows) {
            Object content = row.get("utm_content");
            String postId = postIdOfContent(content != null ? content.toString() : null);
            if (postId == null) {
                continue;
            }
            // _master (old) and _reply (new) rows of one story are added up; a visitor who used
            // both forms would count twice, which cannot happen for a single posted link.
            out.merge(postId,
                new Visits(num(row.get("hits")), num(row.get("human_visits")), num(row.get("human_visitors"))),
                Visits::plus);
        }
        return out;
    }

    private long profileHumanVisitors(Instant since, Instant until) {
        Long n = jdbcTemplate.queryForObject(
            "SELECT COUNT(DISTINCT visitor_key) FROM visit_events "
                + "WHERE occurred_at >= ? AND occurred_at < ? AND " + HUMAN_PREDICATE + " "
                + "AND (utm_campaign = ? OR (utm_campaign IS NULL AND path = '/' AND referrer LIKE 'https://t.co/%'))",
            Long.class,
            Timestamp.from(since), Timestamp.from(until), MarketingUtmUrls.CAMPAIGN_X_PROFILE);
        return n != null ? n : 0L;
    }

    private Map<String, String> titles(List<XOpsAction> originals) {
        List<String> ids = originals.stream()
            .map(XOpsAction::getParentTweetId)
            .filter(id -> id != null && !id.isBlank())
            .distinct()
            .toList();
        Map<String, String> out = new LinkedHashMap<>();
        if (ids.isEmpty()) {
            return out;
        }
        String marks = String.join(",", Collections.nCopies(ids.size(), "?"));
        try {
            for (Map<String, Object> row : jdbcTemplate.queryForList(
                "SELECT id, COALESCE(NULLIF(promo_title, ''), title) AS title FROM posts WHERE id IN (" + marks + ")",
                ids.toArray())) {
                out.put(String.valueOf(row.get("id")), row.get("title") != null ? row.get("title").toString() : null);
            }
        } catch (Exception e) {
            log.debug("[x-original-report] title lookup failed: {}", e.getMessage());
        }
        return out;
    }

    private static long num(Object o) {
        return o instanceof Number n ? n.longValue() : 0L;
    }
}
