package com.againspring.integration;

import com.againspring.marketing.AcquisitionFunnelService;
import com.againspring.repository.community.PostViewRepository;
import com.againspring.service.acquisition.OperatorVisitorSettings;
import com.againspring.service.acquisition.VisitReclassifyService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;

import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * V134 백필 SQL(마커 이하)을 실제 MariaDB에서 그대로 실행해 검증하고,
 * 같은 규칙의 실시간 재분류(VisitReclassifyService)가 같은 결과를 내는지,
 * 퍼널 realVisitors가 운영자를 빼는지 확인한다.
 */
class VisitorTwinBackfillIT extends MariaDbIntegrationSupport {

    private static final String CHROME_WIN =
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36";
    private static final String TCO = "https://t.co/abc";
    private static final String POST = "/community/post_aaa";

    @Autowired
    private JdbcTemplate jdbc;
    @Autowired
    private VisitReclassifyService reclassifyService;
    @Autowired
    private AcquisitionFunnelService funnelService;
    @Autowired
    private PostViewRepository postViewRepository;

    @BeforeEach
    void clean() {
        jdbc.update("DELETE FROM visit_events");
        jdbc.update("DELETE FROM post_views");
        jdbc.update("DELETE FROM system_setting WHERE setting_key LIKE 'acquisition.%'");
    }

    private void visit(String key, Instant at, String path, String cls, String device, String source, String campaign,
                       String referrer) {
        jdbc.update("INSERT INTO visit_events (occurred_at, path, utm_source, utm_campaign, referrer, visitor_key, "
                + "user_agent, is_bot, country, device_type, visitor_class, class_reason) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
            Timestamp.from(at), path, source, campaign, referrer, key, CHROME_WIN,
            cls.startsWith("HUMAN") ? 0 : 1, cls.equals("HUMAN_KR") ? "KR" : "US", device, cls, "seed");
    }

    private void view(String postId, String deviceId, Instant at, String viewerClass) {
        jdbc.update("INSERT INTO post_views (post_id, device_id, viewed_at, viewer_class) VALUES (?,?,?,?)",
            postId, deviceId, Timestamp.from(at), viewerClass);
    }

    private void runBackfill() throws Exception {
        String sql = new ClassPathResource("db/migration/V134__visitor_twin_and_view_class.sql")
            .getContentAsString(StandardCharsets.UTF_8);
        String part = sql.substring(sql.indexOf("-- ==== BACKFILL ===="));
        List<String> stmts = Arrays.stream(part.split(";\\s*\\n"))
            .map(s -> Arrays.stream(s.split("\n")).filter(l -> !l.trim().startsWith("--"))
                .collect(Collectors.joining("\n")).trim())
            .filter(s -> !s.isEmpty()).toList();
        assertThat(stmts).hasSize(3);
        stmts.forEach(jdbc::update);
    }

    private String classOf(String key) {
        return jdbc.queryForObject("SELECT visitor_class FROM visit_events WHERE visitor_key=? ORDER BY id LIMIT 1",
            String.class, key);
    }

    private String viewClassOf(String deviceId) {
        return jdbc.queryForObject("SELECT viewer_class FROM post_views WHERE device_id=?", String.class, deviceId);
    }

    /** 쌍둥이 규칙의 경계 사례. 백필과 실시간 재분류가 같은 표본을 쓴다. */
    private void seedTwinCases(Instant t) {
        // 한국 데스크톱 쌍둥이(1초 간격) — 둘 다 의심
        visit("tw-a", t, POST, "HUMAN_KR", "desktop", "youtube", "c1", TCO);
        visit("tw-b", t.plusSeconds(1), POST, "HUMAN_KR", "desktop", "youtube", "c1", TCO);
        // 해외, referrer 없음(둘 다 NULL), 3초 간격 — 둘 다 의심
        visit("ov-a", t, POST, "HUMAN_OVERSEAS", "desktop", "youtube", "c2", null);
        visit("ov-b", t.plusSeconds(3), POST, "HUMAN_OVERSEAS", "desktop", "youtube", "c2", null);
        // 짝이 이미 의심으로 분류된 경우 — 남은 한쪽도 의심
        visit("half-a", t, POST, "SUSPECT_SCANNER_PROXY", "desktop", "youtube", "c3", null);
        visit("half-b", t.plusSeconds(1), POST, "HUMAN_OVERSEAS", "desktop", "youtube", "c3", null);
        // 4초 간격 — 창 밖, 사람
        visit("late-a", t, POST, "HUMAN_KR", "desktop", "x", "c4", TCO);
        visit("late-b", t.plusSeconds(4), POST, "HUMAN_KR", "desktop", "x", "c4", TCO);
        // 모바일이 끼면 사람
        visit("mob-a", t, POST, "HUMAN_KR", "mobile", "x", "c5", TCO);
        visit("mob-b", t.plusSeconds(1), POST, "HUMAN_KR", "desktop", "x", "c5", TCO);
        // utm_campaign 없는 직접 유입 두 명 — 사람
        visit("org-a", t, "/", "HUMAN_KR", "desktop", null, null, null);
        visit("org-b", t.plusSeconds(1), "/", "HUMAN_KR", "desktop", null, null, null);
        // 캠페인이 다르면 사람
        visit("camp-a", t, POST, "HUMAN_KR", "desktop", "x", "c6", TCO);
        visit("camp-b", t.plusSeconds(1), POST, "HUMAN_KR", "desktop", "x", "c7", TCO);
        // referrer가 다르면 사람
        visit("ref-a", t, POST, "HUMAN_KR", "desktop", "x", "c8", TCO);
        visit("ref-b", t.plusSeconds(1), POST, "HUMAN_KR", "desktop", "x", "c8", "https://t.co/other");
        // 한쪽이 재방문자(이전 행 있음)면 둘 다 사람
        visit("ret-a", t.minusSeconds(3600), "/", "HUMAN_KR", "desktop", null, null, null);
        visit("ret-a", t, POST, "HUMAN_KR", "desktop", "x", "c9", TCO);
        visit("ret-b", t.plusSeconds(1), POST, "HUMAN_KR", "desktop", "x", "c9", TCO);
        // 같은 visitor_key의 연속 두 행(새로고침)은 쌍둥이가 아니다
        visit("same", t, POST, "HUMAN_KR", "desktop", "x", "c10", TCO);
        visit("same", t.plusSeconds(1), POST, "HUMAN_KR", "desktop", "x", "c10", TCO);
    }

    private void assertTwinCases() {
        assertThat(classOf("tw-a")).isEqualTo("SUSPECT_SCANNER_PROXY");
        assertThat(classOf("tw-b")).isEqualTo("SUSPECT_SCANNER_PROXY");
        assertThat(classOf("ov-a")).isEqualTo("SUSPECT_SCANNER_PROXY");
        assertThat(classOf("ov-b")).isEqualTo("SUSPECT_SCANNER_PROXY");
        assertThat(classOf("half-b")).isEqualTo("SUSPECT_SCANNER_PROXY");
        for (String human : List.of("late-a", "late-b", "mob-a", "mob-b", "org-a", "org-b", "camp-a", "camp-b",
            "ref-a", "ref-b", "ret-a", "ret-b", "same")) {
            assertThat(classOf(human)).as(human).isEqualTo("HUMAN_KR");
        }
        assertThat(jdbc.queryForObject(
            "SELECT COUNT(*) FROM visit_events WHERE visitor_key IN ('ret-a','ret-b','same') AND visitor_class <> 'HUMAN_KR'",
            Integer.class)).isZero();
        assertThat(jdbc.queryForObject("SELECT is_bot FROM visit_events WHERE visitor_key='tw-a'", Integer.class))
            .isEqualTo(1);
    }

    @Test
    void backfillFlagsTwinsAndContradictionAndIsIdempotent() throws Exception {
        Instant t = Instant.now().minusSeconds(86_400 * 30L);
        seedTwinCases(t);
        // utm_source/referrer 모순: 짝이 없는 단독 행도 새 키 + 데스크톱이면 의심
        visit("contra", t.plusSeconds(600), POST, "HUMAN_KR", "desktop", "youtube", "c20", TCO);
        visit("contra-mobile", t.plusSeconds(700), POST, "HUMAN_KR", "mobile", "youtube", "c21", TCO);
        visit("contra-yt-ref", t.plusSeconds(800), POST, "HUMAN_KR", "desktop", "youtube", "c22", "https://www.youtube.com/");
        visit("contra-x", t.plusSeconds(900), POST, "HUMAN_KR", "desktop", "x", "c23", "https://www.google.com/");
        visit("contra-ret", t.plusSeconds(1000), "/", "HUMAN_KR", "desktop", null, null, null);
        visit("contra-ret", t.plusSeconds(1100), POST, "HUMAN_KR", "desktop", "youtube", "c24", TCO);
        visit("contra-lookalike", t.plusSeconds(1200), POST, "HUMAN_KR", "desktop", "youtube", "c25", "https://t.co.evil.example/x");

        runBackfill();

        assertTwinCases();
        assertThat(jdbc.queryForObject("SELECT class_reason FROM visit_events WHERE visitor_key='tw-a'", String.class))
            .isEqualTo("bf:twin<=3s:campaign+path,new-key,desktop");
        assertThat(classOf("contra")).isEqualTo("SUSPECT_SCANNER_PROXY");
        assertThat(jdbc.queryForObject("SELECT class_reason FROM visit_events WHERE visitor_key='contra'", String.class))
            .isEqualTo("bf:utm-ref-mismatch:youtube+t.co,new-key,desktop");
        for (String human : List.of("contra-mobile", "contra-yt-ref", "contra-x", "contra-ret", "contra-lookalike")) {
            assertThat(classOf(human)).as(human).isEqualTo("HUMAN_KR");
        }
        assertThat(jdbc.queryForObject(
            "SELECT COUNT(*) FROM visit_events WHERE visitor_key='contra-ret' AND visitor_class <> 'HUMAN_KR'",
            Integer.class)).isZero();

        List<Map<String, Object>> before = jdbc.queryForList(
            "SELECT id, visitor_class, class_reason, is_bot FROM visit_events ORDER BY id");
        runBackfill();
        assertThat(jdbc.queryForList("SELECT id, visitor_class, class_reason, is_bot FROM visit_events ORDER BY id"))
            .isEqualTo(before);
    }

    @Test
    void scheduledReclassifyMatchesBackfillRuleWithinLookback() {
        Instant t = Instant.now().minusSeconds(600);
        seedTwinCases(t);
        // 재분류 기간 밖의 쌍둥이는 건드리지 않는다(백필 몫)
        Instant old = Instant.now().minusSeconds(86_400 * 2L);
        visit("old-a", old, POST, "HUMAN_KR", "desktop", "youtube", "c30", TCO);
        visit("old-b", old.plusSeconds(1), POST, "HUMAN_KR", "desktop", "youtube", "c30", TCO);
        // 쌍둥이 접속이 남긴 조회는 방문 행을 따라 의심으로, 사람 방문이 같이 있으면 그대로
        view("post_aaa", "dev-twin", t.plusSeconds(1), "HUMAN_KR");
        visit("real", t, "/community/post_bbb", "HUMAN_KR", "mobile", "x", "story_scoop", TCO);
        visit("sus", t, "/community/post_bbb", "SUSPECT_SCANNER_PROXY", "desktop", "youtube", "c31", null);
        view("post_bbb", "dev-real", t.plusSeconds(1), "HUMAN_KR");

        VisitReclassifyService.Result first = reclassifyService.reclassify(6);

        assertThat(first.twinVisits()).isEqualTo(5);
        assertTwinCases();
        assertThat(jdbc.queryForObject("SELECT class_reason FROM visit_events WHERE visitor_key='tw-a'", String.class))
            .isEqualTo("twin<=3s:campaign+path,new-key,desktop");
        assertThat(classOf("old-a")).isEqualTo("HUMAN_KR");
        // post_aaa 경로에는 late/mob/camp 등 사람 방문 행이 같은 창에 있으므로 사람이 이긴다
        assertThat(viewClassOf("dev-twin")).isEqualTo("HUMAN_KR");
        assertThat(viewClassOf("dev-real")).isEqualTo("HUMAN_KR");

        VisitReclassifyService.Result second = reclassifyService.reclassify(6);
        assertThat(second.twinVisits()).isZero();
        assertThat(second.views()).isZero();
    }

    @Test
    void viewSyncFollowsSuspectVisitOnlyWhenNoHumanVisitNearby() {
        Instant t = Instant.now().minusSeconds(600);
        visit("s1", t, "/community/post_ccc", "HUMAN_KR", "desktop", "youtube", "c40", TCO);
        visit("s2", t.plusSeconds(1), "/community/post_ccc", "HUMAN_KR", "desktop", "youtube", "c40", TCO);
        view("post_ccc", "dev-s1", t.plusSeconds(1), "HUMAN_KR");
        view("post_ccc", "dev-s2", t.plusSeconds(2), "HUMAN_KR");
        // 같은 사연을 한참 뒤에 본 사람 — 방문 행도 사람
        visit("h1", t.plusSeconds(300), "/community/post_ccc/read", "HUMAN_KR", "mobile", "x", "story_scoop", TCO);
        view("post_ccc", "dev-h1", t.plusSeconds(301), "HUMAN_KR");
        view("post_ccc", "dev-self", t.plusSeconds(400), "BOT_SELF");

        VisitReclassifyService.Result r = reclassifyService.reclassify(6);

        assertThat(r.twinVisits()).isEqualTo(2);
        assertThat(r.views()).isEqualTo(2);
        assertThat(viewClassOf("dev-s1")).isEqualTo("SUSPECT_SCANNER_PROXY");
        assertThat(viewClassOf("dev-s2")).isEqualTo("SUSPECT_SCANNER_PROXY");
        assertThat(viewClassOf("dev-h1")).isEqualTo("HUMAN_KR");
        assertThat(viewClassOf("dev-self")).isEqualTo("BOT_SELF");
        // 실조회 = 사람 분류만
        assertThat(postViewRepository.countHumanViews("post_ccc")).isEqualTo(1);
    }

    @Test
    void backfillClassifiesPostViewsFromNearestVisit() throws Exception {
        Instant t = Instant.now().minusSeconds(86_400 * 10L);
        // ASM 캡처
        visit("cap", t, "/community/post_d1", "BOT_SELF", "desktop", null, null, null);
        view("post_d1", "dev-cap", t.plusSeconds(1), null);
        // 링크 검사기 + 쌍둥이(백필 1단계에서 의심으로 바뀜)
        visit("scan", t, "/community/post_d2", "BOT_SCANNER", "desktop", "youtube", "c50", null);
        visit("t1", t.plusSeconds(2), "/community/post_d2", "HUMAN_KR", "desktop", "youtube", "c50", TCO);
        visit("t2", t.plusSeconds(3), "/community/post_d2", "HUMAN_KR", "desktop", "youtube", "c50", TCO);
        view("post_d2", "dev-t1", t.plusSeconds(3), null);
        // 사람 방문과 봇 방문이 같은 창에 있으면 사람이 이긴다
        visit("scan2", t, "/community/post_d3", "BOT_SCANNER", "desktop", null, null, null);
        visit("human", t.plusSeconds(4), "/community/post_d3/read", "HUMAN_KR", "mobile", "x", "story_scoop", TCO);
        view("post_d3", "dev-human", t.plusSeconds(1), null);
        // 짝이 되는 방문 행이 없거나 창 밖이면 NULL
        visit("far", t, "/community/post_d4", "HUMAN_KR", "mobile", null, null, null);
        view("post_d4", "dev-far", t.plusSeconds(6), null);
        view("post_d5", "dev-none", t, null);
        // 합성 조회와 이미 분류된 행은 건드리지 않는다
        visit("h5", t, "/community/post_d6", "HUMAN_KR", "mobile", null, null, null);
        view("post_d6", "synthetic-post_d6-1", t, null);
        view("post_d6", "dev-preset", t, "BOT_SELF");

        runBackfill();

        assertThat(viewClassOf("dev-cap")).isEqualTo("BOT_SELF");
        assertThat(viewClassOf("dev-t1")).isEqualTo("SUSPECT_SCANNER_PROXY");
        assertThat(viewClassOf("dev-human")).isEqualTo("HUMAN_KR");
        assertThat(viewClassOf("dev-far")).isNull();
        assertThat(viewClassOf("dev-none")).isNull();
        assertThat(viewClassOf("synthetic-post_d6-1")).isNull();
        assertThat(viewClassOf("dev-preset")).isEqualTo("BOT_SELF");
        assertThat(postViewRepository.countHumanViews("post_d3")).isEqualTo(1);
        assertThat(postViewRepository.countHumanViews("post_d1")).isZero();
        assertThat(postViewRepository.countHumanViews("post_d6")).isZero();
    }

    @Test
    void funnelRealVisitorsExcludesOperators() {
        Instant t = Instant.now().minusSeconds(600);
        visit("real-1", t, "/", "HUMAN_KR", "mobile", "x", "story_scoop", TCO);
        visit("real-2", t, "/", "HUMAN_KR", "mobile", "x", "story_scoop", TCO);
        visit("op-key", t, "/", "HUMAN_KR", "desktop", "x", "story_scoop", TCO);
        visit("op-key", t.plusSeconds(60), "/feed", "HUMAN_KR", "desktop", null, null, null);
        // 계정으로 지정한 운영자: user_id가 찍힌 행의 visitor_key 전체가 빠진다
        visit("op-acct", t, "/", "HUMAN_KR", "mobile", null, null, null);
        jdbc.update("UPDATE visit_events SET user_id='admin01' WHERE visitor_key='op-acct'");
        visit("op-acct", t.plusSeconds(60), "/feed", "HUMAN_KR", "mobile", "x", "story_scoop", TCO);

        AcquisitionFunnelService.FunnelDto before = funnelService.funnel(7);
        assertThat(before.operatorVisitors()).isZero();
        assertThat(realVisitors(before, "x")).isEqualTo(4);

        jdbc.update("INSERT INTO system_setting (setting_key, setting_value) VALUES (?, ?)",
            OperatorVisitorSettings.KEY_VISITOR_KEYS, "op-key, not-seen");
        jdbc.update("INSERT INTO system_setting (setting_key, setting_value) VALUES (?, ?)",
            OperatorVisitorSettings.KEY_USER_IDS, "admin01");

        AcquisitionFunnelService.FunnelDto after = funnelService.funnel(7);
        assertThat(after.operatorVisitors()).isEqualTo(2);
        assertThat(realVisitors(after, "x")).isEqualTo(2);
        assertThat(realVisitors(after, "(direct/organic)")).isZero();
        // 다른 칸의 의미는 그대로다 — 운영자도 방문·방문자에는 남는다
        assertThat(after.totalVisitors()).isEqualTo(before.totalVisitors()).isEqualTo(4);
        assertThat(after.totalVisits()).isEqualTo(6);
    }

    private static long realVisitors(AcquisitionFunnelService.FunnelDto dto, String source) {
        return dto.byChannel().stream().filter(r -> r.source().equals(source))
            .mapToLong(AcquisitionFunnelService.ChannelRow::realVisitors).sum();
    }
}
