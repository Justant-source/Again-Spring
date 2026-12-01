-- V133: 포맷 arm 실험 재설계 (효과 보고서 권고 5, docs/_active/marketing-breakout-loop.md §2.7~§2.9)
--
-- 1) outcome 제외 표시: 오염 표본을 지우지 않고 통계에서만 뺀다.
-- 2) 2026-11-21 테스트 영상 오게시분(테스트 잡의 자동 재시도가 게시된 것) 제외 처리.
-- 3) arm을 3개로 줄인다: baseline · short_reveal · kinetic_reveal 유지, dilemma · reaction_reveal 끔.
--    끄기만 한다 — 꺼져 있던 arm을 켜지 않는다(dev·테스트 DB는 변화 없음).
-- 4) 배정 방식 스위치: balanced(블록 무작위 균등 배정). 코드 기본값은 ucb.
--    marketing.experiment.enabled 는 건드리지 않는다.

ALTER TABLE marketing_publication_outcome
  ADD COLUMN excluded       TINYINT(1)  NOT NULL DEFAULT 0,
  ADD COLUMN exclude_reason VARCHAR(32) NULL;

-- 데이터 규칙: 자동 게시 잡인데 재시도 원본이 자동 게시가 아닌 잡(테스트 탭 · preview-batch).
-- 2026-12-01 prod 조회 기준 해당 outcome은 7행(job 4117~4121, 4138, 4139)이다.
UPDATE marketing_publication_outcome o
  JOIN marketing_job j ON j.id = o.job_id
  JOIN marketing_job p ON p.id = j.retry_of_job_id
SET o.excluded = 1, o.exclude_reason = 'TEST_RETRY'
WHERE j.auto_publish = 1 AND COALESCE(p.auto_publish, 0) = 0;

-- 사람이 arm을 고른 잡(자동 게시 아님)의 outcome: 무작위 배정이 아니다.
UPDATE marketing_publication_outcome o
  JOIN marketing_job j ON j.id = o.job_id
SET o.excluded = 1, o.exclude_reason = 'MANUAL_ARM'
WHERE o.excluded = 0 AND o.format_arm IS NOT NULL AND COALESCE(j.auto_publish, 0) = 0;

UPDATE marketing_format_arm
SET enabled = 0, updated_at = CURRENT_TIMESTAMP(3)
WHERE arm_key IN ('dilemma', 'reaction_reveal') AND enabled = 1;

-- epoch = 이 마이그레이션이 적용된 시각(UTC). 이 시각 이후 배정·outcome만 균형·판정에 쓴다.
INSERT INTO system_setting (setting_key, setting_value, updated_at, updated_by)
VALUES
  ('marketing.experiment.allocation_mode',          'balanced', CURRENT_TIMESTAMP(6), 'migration:V133'),
  ('marketing.experiment.target_outcomes_per_arm',  '30',       CURRENT_TIMESTAMP(6), 'migration:V133'),
  ('marketing.experiment.epoch', DATE_FORMAT(UTC_TIMESTAMP(), '%Y-%m-%dT%H:%i:%sZ'), CURRENT_TIMESTAMP(6), 'migration:V133')
ON DUPLICATE KEY UPDATE setting_key = setting_key;
