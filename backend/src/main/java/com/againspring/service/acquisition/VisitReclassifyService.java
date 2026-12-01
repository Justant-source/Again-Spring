package com.againspring.service.acquisition;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

/**
 * 저장 뒤 재분류 — 한 행만 봐서는 알 수 없는 "쌍둥이 자동 접속"을 묶어서 판정한다.
 *
 * <p>배경(2026-12-01 효과 보고서): {@code HUMAN_KR} 고유 방문자의 77%(11-24 주 60명 중 46명)가
 * 같은 링크를 1초 안에 서로 다른 새 visitor_key로 두 번 여는 데스크톱 자동 접속이었다.
 * 국내·해외 IP를 바꿔 가며 나가는 프록시 풀 링크 검사기다. 두 요청이 거의 동시에 들어와
 * 저장 시점에는 서로를 볼 수 없으므로, 저장 뒤 주기적으로 최근 행을 다시 본다.
 *
 * <p>쌍둥이 규칙(전부 만족, 국가 무관):
 * <ul>
 *   <li>두 행의 path · utm_campaign(NULL 아님) · referrer(NULL끼리도 같음)가 같다</li>
 *   <li>visitor_key가 서로 다르고, 두 행 모두 그 visitor_key의 첫 행이다</li>
 *   <li>두 행 모두 데스크톱이다</li>
 *   <li>간격이 {@value VisitorClassifier#TWIN_WINDOW_SECONDS}초 이내다</li>
 *   <li>대상 행은 사람 분류, 짝은 사람 분류 또는 이미 SUSPECT_SCANNER_PROXY다</li>
 * </ul>
 * utm_campaign이 없는 방문(직접·검색 유입)은 건드리지 않는다. 첫 행만 바꾸므로 방문자가
 * 사이트 안에서 더 이동하면 뒤 행은 사람으로 남아 고유 방문자 집계에서 사라지지 않는다.
 * 같은 SQL의 기간 제한 없는 사본이 V134 백필이다.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class VisitReclassifyService {

    /** 재분류 대상 기간(시간). 서버가 잠깐 멈췄다 살아나도 놓친 구간을 다시 본다. */
    static final int LOOKBACK_HOURS = 6;

    /** post_views 행과 같은 사연 경로의 방문 행을 같은 접속으로 보는 창(초). V134 백필과 같은 값. */
    public static final int VIEW_MATCH_SECONDS = 5;

    private static final String HUMAN_CLASSES = "'HUMAN_KR','HUMAN_OVERSEAS','HUMAN_UNKNOWN_GEO'";

    static final String TWIN_SQL = """
        UPDATE visit_events v
        JOIN (
            SELECT DISTINCT a.id
            FROM visit_events a
            JOIN visit_events b
              ON b.utm_campaign = a.utm_campaign
             AND b.path = a.path
             AND b.referrer <=> a.referrer
             AND b.id <> a.id
             AND b.visitor_key <> a.visitor_key
             AND b.occurred_at BETWEEN a.occurred_at - INTERVAL %d SECOND AND a.occurred_at + INTERVAL %d SECOND
            WHERE a.visitor_class IN (%s)
              AND a.device_type = 'desktop'
              AND b.device_type = 'desktop'
              AND b.visitor_class IN (%s,'SUSPECT_SCANNER_PROXY')
              AND a.occurred_at >= NOW() - INTERVAL ? HOUR
              AND NOT EXISTS (SELECT 1 FROM visit_events p WHERE p.visitor_key = a.visitor_key AND p.id < a.id)
              AND NOT EXISTS (SELECT 1 FROM visit_events p WHERE p.visitor_key = b.visitor_key AND p.id < b.id)
        ) t ON t.id = v.id
        SET v.visitor_class = 'SUSPECT_SCANNER_PROXY',
            v.class_reason = ?,
            v.is_bot = 1
        """.formatted(VisitorClassifier.TWIN_WINDOW_SECONDS, VisitorClassifier.TWIN_WINDOW_SECONDS,
            HUMAN_CLASSES, HUMAN_CLASSES);

    /**
     * 조회 행을 방문 행의 재분류에 맞춘다. 조회 시점에는 사람으로 보였지만 같은 사연 경로의
     * 방문 행이 의심으로 바뀌었고, 같은 창 안에 사람 방문 행이 하나도 없을 때만 바꾼다.
     */
    static final String VIEW_SYNC_SQL = """
        UPDATE post_views pv
        SET pv.viewer_class = 'SUSPECT_SCANNER_PROXY'
        WHERE pv.viewer_class IN (%s)
          AND pv.viewed_at >= NOW() - INTERVAL ? HOUR
          AND EXISTS (
              SELECT 1 FROM visit_events ve
              WHERE ve.path IN (CONCAT('/community/', pv.post_id), CONCAT('/community/', pv.post_id, '/read'))
                AND ve.visitor_class = 'SUSPECT_SCANNER_PROXY'
                AND ve.occurred_at BETWEEN pv.viewed_at - INTERVAL %d SECOND AND pv.viewed_at + INTERVAL %d SECOND)
          AND NOT EXISTS (
              SELECT 1 FROM visit_events ve
              WHERE ve.path IN (CONCAT('/community/', pv.post_id), CONCAT('/community/', pv.post_id, '/read'))
                AND ve.visitor_class IN (%s)
                AND ve.occurred_at BETWEEN pv.viewed_at - INTERVAL %d SECOND AND pv.viewed_at + INTERVAL %d SECOND)
        """.formatted(HUMAN_CLASSES, VIEW_MATCH_SECONDS, VIEW_MATCH_SECONDS,
            HUMAN_CLASSES, VIEW_MATCH_SECONDS, VIEW_MATCH_SECONDS);

    private final JdbcTemplate jdbcTemplate;

    /** 5분마다 최근 {@value #LOOKBACK_HOURS}시간을 다시 본다. 실패해도 방문 기록에는 영향이 없다. */
    @Scheduled(initialDelayString = "${acquisition.reclassify.initial-delay-ms:60000}",
        fixedDelayString = "${acquisition.reclassify.interval-ms:300000}")
    public void reclassifyRecent() {
        try {
            Result r = reclassify(LOOKBACK_HOURS);
            if (r.twinVisits() > 0 || r.views() > 0) {
                log.info("[VisitReclassify] twinVisits={} views={}", r.twinVisits(), r.views());
            }
        } catch (Exception e) {
            log.warn("[VisitReclassify] failed: {}", e.toString());
        }
    }

    /** 멱등 — 이미 바뀐 행은 사람 분류가 아니라서 다시 잡히지 않는다. */
    public Result reclassify(int lookbackHours) {
        int twins = jdbcTemplate.update(TWIN_SQL, lookbackHours, VisitorClassifier.TWIN_REASON);
        int views = jdbcTemplate.update(VIEW_SYNC_SQL, lookbackHours);
        return new Result(twins, views);
    }

    /** 이번 실행에서 바뀐 행 수. */
    public record Result(int twinVisits, int views) {}
}
