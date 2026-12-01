package com.againspring.domain.marketing;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

/** 게시 48시간 성과 점수(V132). (job, platform)당 1행. status = SCORED | MISSING. */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "marketing_publication_outcome")
public class MarketingPublicationOutcome {

    public static final String SCORED = "SCORED";
    public static final String MISSING = "MISSING";
    /** 제외 사유(V133): 테스트 잡의 자동 재시도가 게시된 것. */
    public static final String EXCLUDE_TEST_RETRY = "TEST_RETRY";
    /** 제외 사유(V133): arm이 무작위 배정이 아니라 사람이 고른 것(자동 게시가 아닌 arm 잡). */
    public static final String EXCLUDE_MANUAL_ARM = "MANUAL_ARM";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "job_id", nullable = false)
    private Long jobId;

    @Column(name = "post_id", nullable = false, length = 32)
    private String postId;

    @Column(name = "platform", nullable = false, length = 40)
    private String platform;

    @Column(name = "format_arm", length = 32)
    private String formatArm;

    @Column(name = "category", length = 20)
    private String category;

    @Column(name = "hook_emotion", length = 16)
    private String hookEmotion;

    @Column(name = "status", nullable = false, length = 16)
    private String status;

    @Column(name = "published_at", nullable = false)
    private Instant publishedAt;

    @Column(name = "snapshot_at")
    private Instant snapshotAt;

    @Column(name = "primary_metric")
    private Long primaryMetric;

    @Column(name = "engagement")
    private Long engagement;

    @Column(name = "view_ratio")
    private Double viewRatio;

    @Column(name = "eng_ratio")
    private Double engRatio;

    @Column(name = "reward")
    private Double reward;

    @Column(name = "breakout", nullable = false)
    private boolean breakout;

    @Column(name = "computed_at", nullable = false)
    private Instant computedAt;

    /** true면 arm 통계·UCB·주제 편향·기준선 중앙값에서 뺀다(행은 감사용으로 남긴다). */
    @Column(name = "excluded", nullable = false)
    private boolean excluded;

    @Column(name = "exclude_reason", length = 32)
    private String excludeReason;

    public boolean isScored() {
        return SCORED.equals(status);
    }
}
