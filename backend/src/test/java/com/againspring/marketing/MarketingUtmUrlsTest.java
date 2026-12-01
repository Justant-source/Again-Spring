package com.againspring.marketing;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class MarketingUtmUrlsTest {

    @Test
    void utmSourceForTarget_mapsKnownPlatforms() {
        assertThat(MarketingUtmUrls.utmSourceForTarget("x_thread")).isEqualTo("x");
        assertThat(MarketingUtmUrls.utmSourceForTarget("instagram_feed")).isEqualTo("instagram");
        assertThat(MarketingUtmUrls.utmSourceForTarget("instagram_reels")).isEqualTo("instagram");
        assertThat(MarketingUtmUrls.utmSourceForTarget("youtube_shorts")).isEqualTo("youtube");
        assertThat(MarketingUtmUrls.utmSourceForTarget("naver_blog")).isNull();
    }

    @Test
    void buildUrl_matchesPhase1Contract() {
        String url = MarketingUtmUrls.buildUrl("abc123", "x", "story_9");
        assertThat(url).isEqualTo(
            "https://againspring.net/community/abc123"
                + "?utm_source=x"
                + "&utm_medium=organic"
                + "&utm_campaign=story_9"
                + "&utm_content=abc123_master"
        );
    }

    @Test
    void buildPostUrls_andPrimary_preferYoutubeThenX() {
        Map<String, String> urls = MarketingUtmUrls.buildPostUrls(
            "p1",
            List.of("instagram_reels", "youtube_shorts", "x_thread"),
            "story_3"
        );
        assertThat(urls).containsOnlyKeys("instagram_reels", "youtube_shorts", "x_thread");
        assertThat(urls.get("youtube_shorts")).contains("utm_source=youtube");
        assertThat(urls.get("x_thread")).contains("utm_source=x");
        assertThat(urls.get("instagram_reels")).contains("utm_source=instagram");
        assertThat(MarketingUtmUrls.primaryPostUrl("p1", urls)).isEqualTo(urls.get("youtube_shorts"));
    }

    @Test
    void primaryPostUrl_emptyMap_returnsBare() {
        assertThat(MarketingUtmUrls.primaryPostUrl("p1", Map.of()))
            .isEqualTo("https://againspring.net/community/p1");
    }

    @Test
    void buildUrl_withArm_appendsArmToContent() {
        assertThat(MarketingUtmUrls.buildUrl("abc123", "youtube", "story_9", "short_reveal"))
            .endsWith("&utm_campaign=story_9&utm_content=abc123_master.short_reveal");
    }

    @Test
    void buildUrl_nullOrInvalidArm_isByteIdenticalToLegacy() {
        String legacy = MarketingUtmUrls.buildUrl("abc123", "youtube", "story_9");
        assertThat(MarketingUtmUrls.buildUrl("abc123", "youtube", "story_9", null)).isEqualTo(legacy);
        assertThat(MarketingUtmUrls.buildUrl("abc123", "youtube", "story_9", " ")).isEqualTo(legacy);
        assertThat(MarketingUtmUrls.buildUrl("abc123", "youtube", "story_9", "bad.key&x=1")).isEqualTo(legacy);
    }

    @Test
    void buildPostUrls_armOnlyOnVideoTargets() {
        Map<String, String> urls = MarketingUtmUrls.buildPostUrls(
            "p1", List.of("instagram_reels", "youtube_shorts", "x_thread", "instagram_feed"), "story_3", "baseline");
        assertThat(urls.get("youtube_shorts")).endsWith("utm_content=p1_master.baseline");
        assertThat(urls.get("instagram_reels")).endsWith("utm_content=p1_master.baseline");
        assertThat(urls.get("x_thread")).endsWith("utm_content=p1_master");
        assertThat(urls.get("instagram_feed")).endsWith("utm_content=p1_master");
    }

    @Test
    void contentFor_and_parse_roundTrip() {
        assertThat(MarketingUtmUrls.contentFor("desc", "kinetic_reveal")).isEqualTo("desc.kinetic_reveal");
        assertThat(MarketingUtmUrls.contentFor("desc", null)).isEqualTo("desc");
        assertThat(MarketingUtmUrls.armFromContent("desc.kinetic_reveal")).isEqualTo("kinetic_reveal");
        assertThat(MarketingUtmUrls.placementFromContent("desc.kinetic_reveal")).isEqualTo("desc");
        assertThat(MarketingUtmUrls.armFromContent("p1_master")).isNull();
        assertThat(MarketingUtmUrls.placementFromContent("p1_master")).isEqualTo("p1_master");
        assertThat(MarketingUtmUrls.armFromContent(null)).isNull();
    }

    @Test
    void buildPlacedUrl_tagsPlacementInUtmContent() {
        assertThat(MarketingUtmUrls.buildPlacedUrl("post_ab12", "x", "story_scoop", "reply")).isEqualTo(
            "https://againspring.net/community/post_ab12"
                + "?utm_source=x"
                + "&utm_medium=organic"
                + "&utm_campaign=story_scoop"
                + "&utm_content=post_ab12_reply"
        );
    }

    @Test
    void xProfileUrl_isAttributableWithoutAStory() {
        assertThat(MarketingUtmUrls.xProfileUrl()).isEqualTo(
            "https://againspring.net/?utm_source=x&utm_medium=organic&utm_campaign=x_profile&utm_content=profile");
    }

    @Test
    void placedAndProfileLinks_followPlacementArmConvention_withoutArm() {
        String reply = MarketingUtmUrls.buildPlacedUrl("post_ab12", "x", "story_scoop", "reply");
        String content = reply.substring(reply.indexOf("utm_content=") + "utm_content=".length());
        assertThat(MarketingUtmUrls.armFromContent(content)).isNull();
        assertThat(MarketingUtmUrls.placementFromContent(content)).isEqualTo("post_ab12_reply");
        assertThat(MarketingUtmUrls.armFromContent(MarketingUtmUrls.PLACEMENT_PROFILE)).isNull();
    }
}
