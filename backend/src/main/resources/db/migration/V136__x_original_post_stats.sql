-- V136: X 원글(story-scoop) 지표 수집 + 링크 위치 기록
-- Date: 2026-12-01
-- Purpose: 원글 + 자기답글 링크(utm_campaign=story_scoop)는 지금 실사람을 데려오는 유일한 경로인데
--          노출·링크 클릭을 전혀 수집하지 않았다. 원글은 marketing_job이 없어
--          marketing_publication_stats(job_id NOT NULL FK)에 넣을 수 없으므로 전용 스냅샷 표를 둔다.
--          x_ops_action에는 그 원글의 링크 위치와 링크 답글 id를 남긴다.
--          link_placement: REPLY(자기답글 링크) / PROFILE(링크 답글 없음, 프로필 링크에 의존).
--          NULL = V136 이전 행. 2026-11-21 이후 게시분은 전부 자기답글이었으므로 집계는 REPLY로 읽는다.

ALTER TABLE x_ops_action
  ADD COLUMN link_tweet_id  VARCHAR(64) NULL COMMENT 'ORIGINAL: 링크 자기답글 tweet id (실패·PROFILE이면 NULL)',
  ADD COLUMN link_placement VARCHAR(16) NULL COMMENT 'ORIGINAL: REPLY / PROFILE. NULL = V136 이전';

CREATE TABLE x_original_post_stats (
  id                BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  action_id         BIGINT NOT NULL COMMENT 'x_ops_action.id (kind=ORIGINAL). FK 없음',
  post_id           VARCHAR(32) NOT NULL COMMENT '스쿱한 사연 posts.id',
  tweet_id          VARCHAR(64) NOT NULL,
  link_tweet_id     VARCHAR(64) NULL,
  collected_at      TIMESTAMP(3) NOT NULL,
  metrics_json      JSON NOT NULL COMMENT '원글: impressions, likes, replies, reposts, profile_visits, engagements, detail_expands',
  link_metrics_json JSON NULL COMMENT '링크 답글: impressions, link_clicks. 링크 답글이 없으면 NULL',
  partial           BOOLEAN NOT NULL DEFAULT TRUE,
  error_message     VARCHAR(500) NULL,
  created_at        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  INDEX idx_xops_action_collected (action_id, collected_at),
  INDEX idx_xops_collected (collected_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
