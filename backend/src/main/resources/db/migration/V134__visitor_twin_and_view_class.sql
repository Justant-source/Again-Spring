-- 실사람 방문 지표 보정 (2026-12-01)
--
-- 배경: 효과 보고서에서 visitor_class='HUMAN_KR' 고유 방문자가 3~4배 부풀려져 있음을 확인했다.
-- 11-24 주 60명 중 46명이 "쌍둥이 자동 접속"이다 — 같은 링크를 3초 안에 서로 다른 새 visitor_key로
-- 두 번 여는 데스크톱 접속으로, 국내·해외 IP를 바꿔 가며 나가는 프록시 풀 링크 검사기다.
-- V130의 SUSPECT_SCANNER_PROXY 규칙은 해외 + referrer 없음 + 스캐너 직후만 잡아서 이것을 놓쳤다.
-- 또 post_views의 비합성 조회는 대부분 ASM 캡처·링크 검사기인데 구분할 컬럼이 없었다.
--
-- 규칙의 SSOT는 VisitorClassifier.java / VisitReclassifyService.java이고 아래 백필은 같은 규칙의
-- SQL 사본이다(기간 제한만 없다). 임계값 근거(prod 2026-08-29~12-01 실측):
--   * 같은 path+utm_campaign을 다른 visitor_key로 연 연속 행의 간격: 0~1초 148 · 2~3초 15 · 4~5초 2 ·
--     6~10초 2 · 11초 이상 7. 3초 창이 두 봉우리를 가른다.
--   * 3초 창에 걸리는 328행은 전부 데스크톱 · 전부 utm_source=youtube · visitor_key당 1행이다.
--     모바일 · utm_source=x · story_scoop 방문은 0건이다.
--   * utm_source=youtube + referrer t.co 205행은 전부 데스크톱 · visitor_key당 1행이고 199행이 쌍둥이와 겹친다.
--
-- 멱등: 컬럼은 IF NOT EXISTS, 방문 백필은 사람 분류 행만, 조회 백필은 viewer_class IS NULL 행만 건드린다.
-- 이 파일의 백필 구간은 VisitorTwinBackfillIT가 그대로 읽어 실행한다(마커 행 이하).

-- 조회자 분류. 값은 VisitorClass 이름과 같다(VARCHAR — ENUM 아님). NULL = 분류하지 못한 행
-- (합성 조회 'synthetic-%', 방문 계측 이전 조회, 짝이 되는 방문 행이 없는 조회).
ALTER TABLE post_views
    ADD COLUMN IF NOT EXISTS viewer_class VARCHAR(32) NULL;

-- ==== BACKFILL ====

-- 1) 쌍둥이 자동 접속 (국가 무관): path · utm_campaign · referrer가 같고 visitor_key가 다른 데스크톱 두 행이
--    3초 안에 있으며, 두 행 모두 그 visitor_key의 첫 행일 때. utm_campaign이 없는 방문은 건드리지 않는다.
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
     AND b.occurred_at BETWEEN a.occurred_at - INTERVAL 3 SECOND AND a.occurred_at + INTERVAL 3 SECOND
    WHERE a.visitor_class IN ('HUMAN_KR','HUMAN_OVERSEAS','HUMAN_UNKNOWN_GEO')
      AND a.device_type = 'desktop'
      AND b.device_type = 'desktop'
      AND b.visitor_class IN ('HUMAN_KR','HUMAN_OVERSEAS','HUMAN_UNKNOWN_GEO','SUSPECT_SCANNER_PROXY')
      AND NOT EXISTS (SELECT 1 FROM visit_events p WHERE p.visitor_key = a.visitor_key AND p.id < a.id)
      AND NOT EXISTS (SELECT 1 FROM visit_events p WHERE p.visitor_key = b.visitor_key AND p.id < b.id)
) t ON t.id = v.id
SET v.visitor_class = 'SUSPECT_SCANNER_PROXY',
    v.class_reason  = 'bf:twin<=3s:campaign+path,new-key,desktop',
    v.is_bot = 1;

-- 2) utm_source/referrer 모순 (국가 무관): utm_source=youtube인데 referrer가 X 단축 도메인 t.co인
--    데스크톱 행이고, 그 visitor_key의 첫 행일 때. 다른 조합(예: utm_source=x + google.com)은 넣지 않는다.
UPDATE visit_events v
JOIN (
    SELECT a.id
    FROM visit_events a
    WHERE a.visitor_class IN ('HUMAN_KR','HUMAN_OVERSEAS','HUMAN_UNKNOWN_GEO')
      AND a.device_type = 'desktop'
      AND LOWER(TRIM(a.utm_source)) = 'youtube'
      AND LOWER(TRIM(a.referrer)) REGEXP '^[a-z][a-z0-9+.-]*://t[.]co([/?#:]|$)'
      AND a.visitor_key IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM visit_events p WHERE p.visitor_key = a.visitor_key AND p.id < a.id)
) t ON t.id = v.id
SET v.visitor_class = 'SUSPECT_SCANNER_PROXY',
    v.class_reason  = 'bf:utm-ref-mismatch:youtube+t.co,new-key,desktop',
    v.is_bot = 1;

-- 3) 조회자 분류 백필: 합성 조회가 아닌 행에, 같은 사연 경로의 방문 행 중 5초 안에서 가장 가까운 행의 분류를
--    붙인다. 같은 창 안에 사람 방문 행이 있으면 사람이 이긴다(오탐이 미탐보다 비싸다). 짝이 없으면 NULL로 둔다.
--    위 1)·2)를 먼저 실행하므로 쌍둥이 접속의 조회는 SUSPECT_SCANNER_PROXY가 된다.
UPDATE post_views pv
SET pv.viewer_class = (
    SELECT ve.visitor_class
    FROM visit_events ve
    WHERE ve.path IN (CONCAT('/community/', pv.post_id), CONCAT('/community/', pv.post_id, '/read'))
      AND ve.visitor_class IS NOT NULL
      AND ve.visitor_class <> 'UNKNOWN_LEGACY'
      AND ve.occurred_at BETWEEN pv.viewed_at - INTERVAL 5 SECOND AND pv.viewed_at + INTERVAL 5 SECOND
    ORDER BY (ve.visitor_class IN ('HUMAN_KR','HUMAN_OVERSEAS','HUMAN_UNKNOWN_GEO')) DESC,
             ABS(TIMESTAMPDIFF(MICROSECOND, ve.occurred_at, pv.viewed_at)),
             ve.id
    LIMIT 1)
WHERE pv.viewer_class IS NULL
  AND pv.device_id NOT LIKE 'synthetic-%';
