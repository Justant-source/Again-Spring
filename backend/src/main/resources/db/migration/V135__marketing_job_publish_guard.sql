-- V135: 테스트 잡 게시 차단 + 플랫폼별 연속 게시(burst) 가드
-- Date: 2026-12-01
-- Purpose: 2026-11-21 17:28~17:59 KST 테스트(preview-batch) 잡의 자동 재시도 자식 7건이 31분 안에
--          YouTube에 실게시됐다가 삭제됐다. 테스트 여부를 잡에 영속 표시해 게시 직전에 막고,
--          AS가 ASM 게시를 직접 트리거한 시각을 남겨 플랫폼별 N건/M분 상한을 센다.

ALTER TABLE marketing_job
  ADD COLUMN test_job TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN publish_requested_at DATETIME(6) NULL,
  ADD INDEX idx_marketing_job_publish_requested_at (publish_requested_at);

-- 백필 ①: 아직 게시되지 않은 수동(auto_publish=0) 잡 = 테스트 탭·일괄 렌더 잡.
--         과거에 게시 승인으로 실제 게시된 수동 잡(PUBLISHED)은 이력 그대로 둔다.
UPDATE marketing_job SET test_job = 1
WHERE auto_publish = 0 AND status <> 'PUBLISHED';

-- 백필 ②: 일괄 테스트 렌더 잡과 그 직계 재시도 자식(2026-11-21 사고 7건 포함).
UPDATE marketing_job SET test_job = 1 WHERE requested_by = 'preview-batch';
UPDATE marketing_job c
  JOIN marketing_job p ON p.id = c.retry_of_job_id
  SET c.test_job = 1
WHERE p.requested_by = 'preview-batch';
