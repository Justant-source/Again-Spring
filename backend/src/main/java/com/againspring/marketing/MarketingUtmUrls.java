package com.againspring.marketing;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Phase-1 UTM landing URLs for marketing jobs.
 *
 * <pre>
 * https://againspring.net/community/{postId}
 *   ?utm_source={x|instagram|youtube}
 *   &amp;utm_medium=organic
 *   &amp;utm_campaign=story_{jobId}
 *   &amp;utm_content={postId}_master
 * </pre>
 *
 * <p><b>utm_content 규약</b> (2026-12-01, 포맷 실험 arm 귀속):
 * {@code utm_content = <placement>[.<armKey>]}.
 * <ul>
 *   <li>{@code placement} — 링크가 놓인 자리. 문자는 {@code [A-Za-z0-9_-]}만 쓰고 점(.)은 쓰지 않는다.
 *       기존 대표 링크의 placement는 {@code {postId}_master} 그대로다.</li>
 *   <li>{@code armKey} — 포맷 arm 키({@code [a-z0-9_]}, 최대 32자). 영상 타깃
 *       ({@code instagram_reels}·{@code youtube_shorts})이고 잡에 arm이 있을 때만 붙는다.</li>
 * </ul>
 * arm이 없으면 값이 기존과 바이트 단위로 같다. 해석은 마지막 점을 기준으로 자른다
 * ({@link #armFromContent(String)}).
 *
 * <p>같은 규약 안의 placement 값들 (arm 없음 — arm은 영상 타깃에만 붙는다):
 * <ul>
 *   <li>X 원글(사연 스쿱): {@code utm_campaign=story_scoop}, placement {@code {postId}_reply}
 *       (링크 셀프 답글). 2026-12-01 이전 행은 {@code {postId}_master} — 그것도 셀프 답글이다.</li>
 *   <li>X 프로필 링크: 사연이 없으므로 {@link #xProfileUrl()}
 *       ({@code utm_campaign=x_profile}, placement {@code profile}).</li>
 * </ul>
 */
public final class MarketingUtmUrls {

    public static final String COMMUNITY_BASE = "https://againspring.net/community/";
    public static final String MEDIUM = "organic";
    public static final String CONTENT_SUFFIX = "_master";
    /** utm_content에서 placement와 arm 키를 가르는 구분자. placement에는 쓰지 않는다. */
    public static final char ARM_SEPARATOR = '.';
    private static final java.util.regex.Pattern ARM_KEY = java.util.regex.Pattern.compile("[a-z0-9_]{1,32}");

    /** {@code utm_campaign} of X story-scoop originals. */
    public static final String CAMPAIGN_STORY_SCOOP = "story_scoop";
    /** {@code utm_campaign} of the X profile link. */
    public static final String CAMPAIGN_X_PROFILE = "x_profile";
    /** {@code utm_content} tag for a link posted as a self-reply under the original. */
    public static final String PLACEMENT_REPLY = "reply";
    public static final String PLACEMENT_PROFILE = "profile";

    private MarketingUtmUrls() {}

    public static String campaignForJob(long jobId) {
        return "story_" + jobId;
    }

    /**
     * Map ASM target platform id → {@code utm_source}. Unknown platforms return null
     * (no UTM attachment).
     */
    public static String utmSourceForTarget(String target) {
        if (target == null || target.isBlank()) {
            return null;
        }
        String id = target.trim().toLowerCase(Locale.ROOT);
        return switch (id) {
            case "x_thread", "x" -> "x";
            case "instagram_feed", "instagram_reels", "instagram" -> "instagram";
            case "youtube_shorts", "youtube" -> "youtube";
            default -> null;
        };
    }

    public static String buildUrl(String postId, String utmSource, String campaign) {
        return buildUrl(postId, utmSource, campaign, null);
    }

    /** 대표 링크. {@code armKey}가 유효하면 {@code utm_content={postId}_master.<armKey>}. */
    public static String buildUrl(String postId, String utmSource, String campaign, String armKey) {
        String content = contentFor(postId + CONTENT_SUFFIX, armKey);
        return COMMUNITY_BASE + postId
            + "?utm_source=" + enc(utmSource)
            + "&utm_medium=" + enc(MEDIUM)
            + "&utm_campaign=" + enc(campaign)
            + "&utm_content=" + enc(content);
    }

    /**
     * {@code utm_content} 값을 만든다: {@code <placement>} 또는 {@code <placement>.<armKey>}.
     * arm 키가 없거나 형식에 맞지 않으면 placement만 돌려준다(링크가 깨지지 않게).
     */
    public static String contentFor(String placement, String armKey) {
        String arm = normalizeArmKey(armKey);
        return arm == null ? placement : placement + ARM_SEPARATOR + arm;
    }

    /** {@code utm_content}에서 arm 키를 꺼낸다. 없으면 null. */
    public static String armFromContent(String utmContent) {
        if (utmContent == null) {
            return null;
        }
        int i = utmContent.lastIndexOf(ARM_SEPARATOR);
        return i < 0 ? null : normalizeArmKey(utmContent.substring(i + 1));
    }

    /** {@code utm_content}에서 placement를 꺼낸다(arm 접미사가 없으면 값 그대로). */
    public static String placementFromContent(String utmContent) {
        if (utmContent == null) {
            return null;
        }
        return armFromContent(utmContent) == null
            ? utmContent : utmContent.substring(0, utmContent.lastIndexOf(ARM_SEPARATOR));
    }

    /** 영상 타깃만 arm 귀속 대상이다(arm은 영상 플랫폼에만 배정된다). */
    public static boolean isArmTarget(String target) {
        return "instagram_reels".equals(target) || "youtube_shorts".equals(target);
    }

    private static String normalizeArmKey(String armKey) {
        if (armKey == null) {
            return null;
        }
        String k = armKey.trim().toLowerCase(Locale.ROOT);
        return ARM_KEY.matcher(k).matches() ? k : null;
    }

    /**
     * Story URL whose placement is {@code {postId}_{placementTag}} instead of {@code {postId}_master}.
     * Same {@code utm_content=<placement>[.<armKey>]} convention; no arm (not a video target).
     */
    public static String buildPlacedUrl(String postId, String utmSource, String campaign, String placementTag) {
        return COMMUNITY_BASE + postId
            + "?utm_source=" + enc(utmSource)
            + "&utm_medium=" + enc(MEDIUM)
            + "&utm_campaign=" + enc(campaign)
            + "&utm_content=" + enc(contentFor(postId + "_" + placementTag, null));
    }

    /**
     * URL to put in the X profile "website" field (set by hand on X). Without it, profile-link
     * visits can only be guessed from {@code referrer=t.co} + path {@code /}.
     */
    public static String xProfileUrl() {
        return "https://againspring.net/?utm_source=x&utm_medium=" + MEDIUM
            + "&utm_campaign=" + CAMPAIGN_X_PROFILE + "&utm_content=" + PLACEMENT_PROFILE;
    }

    /** Bare story URL (no UTM) — fallback when no target maps to a known source. */
    public static String barePostUrl(String postId) {
        return COMMUNITY_BASE + postId;
    }

    /**
     * Per-target landing URLs keyed by ASM platform id (e.g. {@code x_thread}).
     * Targets without a known {@code utm_source} are omitted.
     */
    public static Map<String, String> buildPostUrls(String postId, List<String> targets, String campaign) {
        return buildPostUrls(postId, targets, campaign, null);
    }

    /** {@code armKey}는 영상 타깃 URL의 {@code utm_content}에만 붙는다. X·IG 피드 URL은 그대로다. */
    public static Map<String, String> buildPostUrls(String postId, List<String> targets, String campaign,
                                                    String armKey) {
        Map<String, String> urls = new LinkedHashMap<>();
        if (targets == null) {
            return urls;
        }
        for (String target : targets) {
            if (target == null || target.isBlank()) {
                continue;
            }
            String id = target.trim().toLowerCase(Locale.ROOT);
            String source = utmSourceForTarget(id);
            if (source == null) {
                continue;
            }
            urls.putIfAbsent(id, buildUrl(postId, source, campaign, isArmTarget(id) ? armKey : null));
        }
        return urls;
    }

    /**
     * Single {@code brief.post_url} for ASM (still reads one URL). Prefer YouTube then X
     * then any mapped URL; else bare community path.
     */
    public static String primaryPostUrl(String postId, Map<String, String> postUrls) {
        if (postUrls == null || postUrls.isEmpty()) {
            return barePostUrl(postId);
        }
        if (postUrls.containsKey("youtube_shorts")) {
            return postUrls.get("youtube_shorts");
        }
        if (postUrls.containsKey("x_thread")) {
            return postUrls.get("x_thread");
        }
        if (postUrls.containsKey("x")) {
            return postUrls.get("x");
        }
        return postUrls.values().iterator().next();
    }

    private static String enc(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }
}
