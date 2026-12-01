package com.againspring.marketing;

import com.againspring.service.acquisition.OperatorVisitorSettings;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * 유입 퍼널 — 노출 다음 단계부터 가입까지를 한 화면에서 본다.
 *
 * <p>배경(2026-08-29): 어드민 마케팅 탭은 "발행 성공"과 플랫폼 지표(뷰·도달)까지만
 * 보여줬다. 그래서 한 달 동안 "8만 뷰가 방문 0"이라는 사실을 어떤 화면도 말해주지
 * 않았고, 발행 건수가 성과처럼 읽혔다. 이 서비스는 그 다음 칸들을 채운다.
 *
 * <p>집계 원칙:
 * <ul>
 *   <li>봇은 항상 제외한다({@code is_bot = 0}). 링크 검사 크롤러를 유입으로 세면
 *       0을 성과로 오독한다 — 실제로 t.co 유입 114건이 전부 봇이었다.</li>
 *   <li>가입은 {@code users.acquisition_source} 기준. 채널을 모르는 가입은
 *       {@code (unknown)}으로 따로 센다 — 합계를 부풀리지 않기 위해서다.</li>
 *   <li>AI 페르소나({@code synthetic})와 e2e 계정은 사람 수에서 뺀다.</li>
 *   <li>{@code realVisitors}는 HUMAN_KR 분류에서 운영자 visitor_key를 뺀 수다
 *       ({@link OperatorVisitorSettings}). 다른 칸은 운영자를 빼지 않는다.</li>
 * </ul>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AcquisitionFunnelService {

    private final JdbcTemplate jdbcTemplate;
    private final OperatorVisitorSettings operatorVisitorSettings;

    /**
     * "사람 가입자" 조건.
     *
     * <p>2026-08-29: prod에 e2e 픽스처 계정 10개(`e2epersona01`~`10`, 2026-08-01 생성)가
     * 남아 있어 30일 사람 가입이 11명으로 잡혔다. 실제로는 1명이다. 유입 판정의 최종
     * 지표라 이 오차가 그대로 오독으로 이어진다. 실제 사용자 id는 26자 hex라
     * `e2e` 접두사와 겹치지 않는다.
     *
     * <p>근본 해결은 prod에서 픽스처 계정을 정리하는 것이지만, 운영 데이터 변경은
     * 별도 승인이 필요하므로 집계 쪽에서 먼저 막는다.
     */
    private static final String HUMAN_USER_PREDICATE =
        "synthetic = 0 AND is_guest = 0 AND deleted_at IS NULL AND id NOT LIKE 'e2e%'";

    public record ChannelRow(
        String source,
        long visits,
        long visitors,
        long sessions,
        long signups,
        /** HUMAN_KR 분류 방문자 수에서 운영자를 뺀 값 — "실제 한국 방문자" 기준. */
        long realVisitors
    ) {}

    /** 방문자 분류별 집계(봇 포함). visitorClass가 NULL이면 "UNCLASSIFIED". */
    public record ClassRow(String visitorClass, long visits, long visitors) {}

    public record DailyRow(
        String date,
        long visits,
        long visitors,
        long signups
    ) {}

    public record BotSplit(long human, long bot) {}

    public record FunnelDto(
        int days,
        long totalVisits,
        long totalVisitors,
        long totalSignups,
        BotSplit botSplit,
        /** 기간 안에 HUMAN_KR로 잡혔지만 운영자 목록에 있어 realVisitors에서 뺀 고유 방문자 수. */
        long operatorVisitors,
        List<ClassRow> byClass,
        List<ChannelRow> byChannel,
        List<DailyRow> daily,
        List<Map<String, Object>> topReferrers,
        List<Map<String, Object>> topPaths
    ) {}

    public FunnelDto funnel(int days) {
        int window = Math.max(1, Math.min(days, 180));

        long totalVisits = count(
            "SELECT COUNT(*) FROM visit_events WHERE is_bot = 0 AND occurred_at >= NOW() - INTERVAL ? DAY",
            window);
        long totalVisitors = count(
            "SELECT COUNT(DISTINCT visitor_key) FROM visit_events "
                + "WHERE is_bot = 0 AND visitor_key IS NOT NULL AND occurred_at >= NOW() - INTERVAL ? DAY",
            window);
        long humans = totalVisits;
        long bots = count(
            "SELECT COUNT(*) FROM visit_events WHERE is_bot = 1 AND occurred_at >= NOW() - INTERVAL ? DAY",
            window);

        long totalSignups = count(
            "SELECT COUNT(*) FROM users WHERE " + HUMAN_USER_PREDICATE
                + " AND created_at >= NOW() - INTERVAL ? DAY",
            window);

        Set<String> operatorKeys = operatorVisitorKeys();
        List<ChannelRow> byChannel = channelRows(window, operatorKeys);
        long operatorVisitors = operatorKeys.isEmpty() ? 0L : count(
            "SELECT COUNT(DISTINCT visitor_key) FROM visit_events "
                + "WHERE visitor_class = 'HUMAN_KR' AND occurred_at >= NOW() - INTERVAL ? DAY "
                + "AND visitor_key IN (" + placeholders(operatorKeys.size()) + ")",
            args(window, operatorKeys));
        List<DailyRow> daily = dailyRows(window);

        List<Map<String, Object>> referrers = jdbcTemplate.queryForList("""
            SELECT COALESCE(NULLIF(SUBSTRING_INDEX(SUBSTRING_INDEX(referrer, '/', 3), '//', -1), ''), '(direct)') AS host,
                   COUNT(*) AS visits
            FROM visit_events
            WHERE is_bot = 0 AND occurred_at >= NOW() - INTERVAL ? DAY
            GROUP BY host ORDER BY visits DESC LIMIT 15
            """, window);

        List<Map<String, Object>> paths = jdbcTemplate.queryForList("""
            SELECT path, COUNT(*) AS visits, COUNT(DISTINCT visitor_key) AS visitors
            FROM visit_events
            WHERE is_bot = 0 AND occurred_at >= NOW() - INTERVAL ? DAY
            GROUP BY path ORDER BY visits DESC LIMIT 15
            """, window);

        return new FunnelDto(
            window, totalVisits, totalVisitors, totalSignups,
            new BotSplit(humans, bots), operatorVisitors, classRows(window), byChannel, daily, referrers, paths);
    }

    /**
     * 운영자 visitor_key 집합 = 설정에 적힌 키 + 설정에 적힌 계정으로 기록된 방문 행의 키.
     * 설정 조회가 실패해도 퍼널은 나와야 하므로 빈 집합으로 떨어진다(아무도 제외하지 않음).
     */
    private Set<String> operatorVisitorKeys() {
        try {
            Set<String> keys = new LinkedHashSet<>(operatorVisitorSettings.visitorKeys());
            Set<String> userIds = operatorVisitorSettings.userIds();
            if (!userIds.isEmpty()) {
                keys.addAll(jdbcTemplate.queryForList(
                    "SELECT DISTINCT visitor_key FROM visit_events WHERE visitor_key IS NOT NULL "
                        + "AND user_id IN (" + placeholders(userIds.size()) + ")",
                    String.class, userIds.toArray()));
            }
            return keys;
        } catch (Exception e) {
            log.warn("operator visitor lookup failed: {}", e.toString());
            return Collections.emptySet();
        }
    }

    private static String placeholders(int n) {
        return String.join(",", Collections.nCopies(n, "?"));
    }

    /** 운영자 키(IN 절) 뒤에 window가 오는 SQL용 인자 배열. */
    private static Object[] argsKeysFirst(Set<String> keys, int window) {
        List<Object> out = new ArrayList<>(keys);
        out.add(window);
        return out.toArray();
    }

    private static Object[] args(int window, Set<String> keys) {
        List<Object> out = new ArrayList<>();
        out.add(window);
        out.addAll(keys);
        return out.toArray();
    }

    private List<ClassRow> classRows(int window) {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList("""
            SELECT COALESCE(visitor_class, 'UNCLASSIFIED') AS visitor_class,
                   COUNT(*) AS visits,
                   COUNT(DISTINCT visitor_key) AS visitors
            FROM visit_events
            WHERE occurred_at >= NOW() - INTERVAL ? DAY
            GROUP BY visitor_class ORDER BY visits DESC
            """, window);
        List<ClassRow> out = new ArrayList<>();
        for (Map<String, Object> row : rows) {
            out.add(new ClassRow(String.valueOf(row.get("visitor_class")),
                num(row.get("visits")), num(row.get("visitors"))));
        }
        return out;
    }

    private List<ChannelRow> channelRows(int window, Set<String> operatorKeys) {
        // 방문 쪽과 가입 쪽은 서로 다른 테이블이라 채널 키로 합친다.
        // realVisitors만 운영자 visitor_key를 뺀다. visits·visitors·sessions는 기존 의미 그대로다.
        String notOperator = operatorKeys.isEmpty()
            ? ""
            : " AND visitor_key NOT IN (" + placeholders(operatorKeys.size()) + ")";
        List<Map<String, Object>> visitRows = jdbcTemplate.queryForList("""
            SELECT COALESCE(utm_source, '(direct/organic)') AS source,
                   COUNT(*) AS visits,
                   COUNT(DISTINCT visitor_key) AS visitors,
                   COUNT(DISTINCT session_key) AS sessions,
                   COUNT(DISTINCT CASE WHEN visitor_class = 'HUMAN_KR'%s THEN visitor_key END) AS real_visitors
            FROM visit_events
            WHERE is_bot = 0 AND occurred_at >= NOW() - INTERVAL ? DAY
            GROUP BY source
            """.formatted(notOperator), argsKeysFirst(operatorKeys, window));

        List<Map<String, Object>> signupRows = jdbcTemplate.queryForList(
            "SELECT COALESCE(acquisition_source, '(unknown)') AS source, COUNT(*) AS signups "
                + "FROM users WHERE " + HUMAN_USER_PREDICATE
                + " AND created_at >= NOW() - INTERVAL ? DAY GROUP BY source",
            window);

        java.util.Map<String, Long> signupBySource = new java.util.LinkedHashMap<>();
        for (Map<String, Object> row : signupRows) {
            signupBySource.put(String.valueOf(row.get("source")), num(row.get("signups")));
        }

        List<ChannelRow> out = new ArrayList<>();
        java.util.Set<String> seen = new java.util.HashSet<>();
        for (Map<String, Object> row : visitRows) {
            String source = String.valueOf(row.get("source"));
            seen.add(source);
            out.add(new ChannelRow(
                source,
                num(row.get("visits")),
                num(row.get("visitors")),
                num(row.get("sessions")),
                signupBySource.getOrDefault(source, 0L),
                num(row.get("real_visitors"))));
        }
        // 방문 기록 없이 가입만 있는 채널(쿠키만 남고 방문 기록이 유실된 경우)도 보여준다.
        signupBySource.forEach((source, signups) -> {
            if (!seen.contains(source)) {
                out.add(new ChannelRow(source, 0, 0, 0, signups, 0));
            }
        });
        out.sort((a, b) -> Long.compare(b.visits(), a.visits()));
        return out;
    }

    private List<DailyRow> dailyRows(int window) {
        List<Map<String, Object>> visits = jdbcTemplate.queryForList("""
            SELECT DATE(occurred_at) AS d, COUNT(*) AS visits, COUNT(DISTINCT visitor_key) AS visitors
            FROM visit_events
            WHERE is_bot = 0 AND occurred_at >= NOW() - INTERVAL ? DAY
            GROUP BY d ORDER BY d
            """, window);
        List<Map<String, Object>> signups = jdbcTemplate.queryForList(
            "SELECT DATE(created_at) AS d, COUNT(*) AS signups FROM users WHERE "
                + HUMAN_USER_PREDICATE
                + " AND created_at >= NOW() - INTERVAL ? DAY GROUP BY d ORDER BY d",
            window);

        java.util.Map<String, Long> signupByDay = new java.util.HashMap<>();
        for (Map<String, Object> row : signups) {
            signupByDay.put(String.valueOf(row.get("d")), num(row.get("signups")));
        }

        List<DailyRow> out = new ArrayList<>();
        for (Map<String, Object> row : visits) {
            String d = String.valueOf(row.get("d"));
            out.add(new DailyRow(d, num(row.get("visits")), num(row.get("visitors")),
                signupByDay.getOrDefault(d, 0L)));
        }
        return out;
    }

    private long count(String sql, Object... args) {
        Long v = jdbcTemplate.queryForObject(sql, Long.class, args);
        return v != null ? v : 0L;
    }

    private static long num(Object o) {
        return o instanceof Number n ? n.longValue() : 0L;
    }
}
