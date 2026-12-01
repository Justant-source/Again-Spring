package com.againspring.integration;

import com.againspring.domain.User;
import com.againspring.domain.community.Post;
import com.againspring.domain.marketing.MarketingHolding;
import com.againspring.domain.marketing.MarketingHoldingStatus;
import com.againspring.repository.UserRepository;
import com.againspring.repository.community.PostRepository;
import com.againspring.repository.community.PostViewRepository;
import com.againspring.repository.marketing.MarketingHoldingRepository;
import com.againspring.repository.marketing.MarketingHoldingRepository.DueHoldingProjection;
import com.againspring.repository.marketing.MarketingHoldingRepository.HoldingCandidateProjection;
import com.againspring.service.admin.DashboardOpsService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * 마케팅 사연 선정·운영 통계는 실조회(post_views.viewer_class LIKE 'HUMAN%')를 쓰고,
 * 공개 카운터 posts.view_count는 그대로 둔다는 계약을 실제 MariaDB에서 확인한다.
 */
class MarketingHumanViewsIT extends MariaDbIntegrationSupport {

    private static final String AUTHOR = "hv_author";
    private static final String FRESH = "hv_post_fresh";
    private static final String DUE = "hv_post_due";

    @Autowired
    private JdbcTemplate jdbc;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private PostRepository postRepository;
    @Autowired
    private PostViewRepository postViewRepository;
    @Autowired
    private MarketingHoldingRepository holdingRepository;
    @Autowired
    private DashboardOpsService dashboardOpsService;

    /** 컨테이너를 다른 IT와 공유한다 — 심은 사용자·사연이 그쪽 집계(가입 수 등)에 섞이지 않게 지운다. */
    @AfterEach
    void cleanup() {
        jdbc.update("DELETE FROM marketing_holding WHERE post_id IN (?, ?)", FRESH, DUE);
        jdbc.update("DELETE FROM post_views WHERE post_id IN (?, ?)", FRESH, DUE);
        jdbc.update("DELETE FROM posts WHERE id IN (?, ?)", FRESH, DUE);
        jdbc.update("DELETE FROM users WHERE id = ?", AUTHOR);
    }

    @BeforeEach
    void seed() {
        cleanup();

        userRepository.saveAndFlush(User.builder().id(AUTHOR).nickname("hv-author").build());
        postRepository.saveAndFlush(Post.builder().id(FRESH).authorId(AUTHOR).title("fresh").build());
        postRepository.saveAndFlush(Post.builder().id(DUE).authorId(AUTHOR).title("due").build());
        // 공개 카운터는 합성 조회로 부풀어 있다.
        jdbc.update("UPDATE posts SET view_count = 57 WHERE id IN (?, ?)", FRESH, DUE);
        // DB 시계 기준으로 옮긴다(JVM·세션 타임존 차이로 24h 경계가 흔들리지 않게).
        jdbc.update("UPDATE posts SET created_at = DATE_SUB(NOW(6), INTERVAL 30 HOUR) WHERE id = ?", DUE);

        for (String post : List.of(FRESH, DUE)) {
            view(post, "dev-h1", "HUMAN_KR");
            view(post, "dev-h2", "HUMAN_OVERSEAS");
            view(post, "dev-bot", "BOT_SELF");
            view(post, "dev-scan", "SUSPECT_SCANNER_PROXY");
            view(post, "dev-null", null);
            view(post, "synthetic-" + post + "-1", null);
        }
        holdingRepository.saveAndFlush(MarketingHolding.builder()
            .postId(DUE).status(MarketingHoldingStatus.IN_POOL).build());
    }

    private void view(String postId, String deviceId, String viewerClass) {
        jdbc.update("INSERT INTO post_views (post_id, device_id, viewed_at, viewer_class) VALUES (?,?,NOW(3),?)",
            postId, deviceId, viewerClass);
    }

    @Test
    void activeCandidates_viewCountIsHumanViews() {
        HoldingCandidateProjection row = holdingRepository.findActiveCandidates().stream()
            .filter(r -> FRESH.equals(r.getId())).findFirst().orElseThrow();

        assertThat(row.getViewCount().longValue()).isEqualTo(2L);
        assertThat(postViewRepository.countHumanViews(FRESH)).isEqualTo(2L);
    }

    @Test
    void dueHoldings_viewCountIsHumanViews() {
        DueHoldingProjection row = holdingRepository
            .findDueHoldings(Instant.now().minus(7, ChronoUnit.DAYS)).stream()
            .filter(r -> DUE.equals(r.getPostId())).findFirst().orElseThrow();

        assertThat(row.getViewCount().longValue()).isEqualTo(2L);
    }

    @Test
    void hotPosts_scoreAndViewCountUseHumanViews() {
        DashboardOpsService.HotPostDto hot = dashboardOpsService.getHotPosts(24, 100).stream()
            .filter(p -> FRESH.equals(p.getId())).findFirst().orElseThrow();

        assertThat(hot.getViewCount()).isEqualTo(2.0);
        assertThat(hot.getScore()).isEqualTo(0.2); // 투표 0 · 댓글 0 · 실조회 2 × 0.1
    }

    @Test
    void publicCounterIsUntouched() {
        holdingRepository.findActiveCandidates();
        dashboardOpsService.getHotPosts(24, 100);

        assertThat(jdbc.queryForObject("SELECT view_count FROM posts WHERE id = ?", Integer.class, FRESH))
            .isEqualTo(57);
    }
}
