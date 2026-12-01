package com.againspring.domain.marketing;

import jakarta.persistence.*;
import lombok.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.Instant;

/**
 * Marketing job for ASM (Again-Spring-Marketing) service
 * Tracks the state of marketing content generation and publishing
 */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "marketing_job")
@EntityListeners(AuditingEntityListener.class)
public class MarketingJob {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(unique = true, length = 64)
    private String remoteJobId;

    @Column(nullable = false, length = 32)
    private String postId;

    @Column(unique = true, length = 80)
    private String idempotencyKey;

    @Column(nullable = false, length = 20)
    @Builder.Default
    private String status = "REQUESTED";

    @Column(length = 20)
    private String phase;

    /** Last status reported by ASM. Local status may be WAITING_EXTERNAL/SLA_BREACHED. */
    @Column(length = 32)
    private String remoteStatus;

    /** Last phase reported by ASM; retained independently of the local display phase. */
    @Column(length = 128)
    private String remotePhase;

    /** Detail of a transient remote processing delay. It is not a terminal publish error. */
    @Column(columnDefinition = "TEXT")
    private String processingDetail;

    /** First time AS started waiting for a remote job after its transient timeout. */
    @Column
    private Instant waitingExternalSince;

    /** Set once the remote generation has exceeded the operational processing SLA. */
    @Column
    private Instant slaBreachedAt;

    @Column
    @Builder.Default
    private Double progress = 0.0;

    @Column(columnDefinition = "JSON")
    private String targets;

    @Column
    @Builder.Default
    private Boolean autoPublish = false;

    @Column(columnDefinition = "JSON")
    private String artifacts;

    @Column(columnDefinition = "JSON")
    private String publications;

    @Column(columnDefinition = "TEXT")
    private String errorMessage;

    /** Stable, operator-actionable code for generation/quality failures. */
    @Column(length = 64)
    private String failureCode;

    /** Renderer stage that produced the terminal failure (for example TTS or LAYOUT). */
    @Column(length = 64)
    private String failureStage;

    /** Whether a new generation attempt is expected to be meaningful without code changes. */
    @Column
    private Boolean retryable;

    /** Sanitized, operator-facing failure summary. Raw provider/LLM output is never stored here. */
    @Column(length = 1000)
    private String errorSummary;

    /** Safe generation facts only (counts, limits and error category; never raw LLM output). */
    @Column(columnDefinition = "JSON")
    private String generationDiagnostics;

    /** Duration reported by the renderer for the final MP4, when available. */
    @Column
    private Long actualDurationMs;

    /** Previous local job when this is an explicit quality-regeneration child. */
    @Column
    private Long retryOfJobId;

    /** One-based generation attempt number within a regeneration lineage. */
    @Column
    @Builder.Default
    private Integer generationAttempt = 1;

    /** Actor id; force path uses {@code admin:force:} + JWT subject (UUID → up to ~48). */
    @Column(length = 128)
    private String requestedBy;

    @Column
    @Builder.Default
    private Integer pollFailCount = 0;

    @Column
    private Instant lastPolledAt;

    /**
     * Scheduled publish time for this job.
     * Never null; enforced by DB constraint and application logic (Decision #10).
     * Always populated at job creation; updated when the job is deferred to a later time.
     * This ensures no job can become "orphaned" without a publish schedule.
     */
    @Column(nullable = false)
    private Instant scheduledPublishAt;

    /**
     * Number of times this job was rescheduled (count of deferrals).
     * Default = 0 (published at original scheduled time or immediately).
     * Incremented each time the job is deferred due to capacity constraints.
     */
    @Column
    @Builder.Default
    private Integer rescheduledCount = 0;

    /**
     * Reason for the most recent reschedule.
     * Examples: "scheduled_time_passed", "capacity_exhausted", "daily_quota_exceeded".
     * Nullable; populated only if rescheduledCount > 0.
     */
    @Column(length = 255)
    private String rescheduledReason;

    /**
     * The original scheduled publish time before any reschedules.
     * Nullable; set at job creation if scheduledPublishAt is planned.
     * Used to track when the job was originally supposed to be published,
     * regardless of how many times it was rescheduled.
     */
    @Column
    private Instant originalScheduledAt;

    /**
     * The timestamp of the most recent reschedule event.
     * Nullable; updated whenever the job is deferred.
     */
    @Column
    private Instant lastRescheduledAt;

    /**
     * Render profile for this video job (WS6.1).
     * Values: "marketing_fast" (v1) or "marketing_v2" (v2).
     * Nullable; NULL or unset = interpret as "marketing_fast" for backward compatibility.
     * Set at job creation via env MARKETING_RENDER_PROFILE or explicit request.
     * Used in admin test tab to distinguish and filter renders, enable side-by-side comparison.
     */
    @Column(length = 32)
    private String renderProfile;

    /** 훅 프롬프트 규칙 버전 태그(V129). NULL = v1(태그 도입 전). brief.hook_rule 과 동일 값. */
    @Column(length = 16)
    private String hookRule;

    /** 포맷 실험 arm 키(V132). NULL = 실험 비대상(현행 동작). */
    @Column(name = "format_arm", length = 32)
    private String formatArm;

    /**
     * 테스트(렌더 전용) 잡(V135). true면 어떤 경로로도 실제 플랫폼에 게시하지 않는다.
     * 수동 생성(autoPublish=false)·테스트 탭 arm 렌더·일괄 테스트 렌더와 그 재시도/재구동 자식이 해당한다.
     * {@link com.againspring.marketing.MarketingPublishGuard}가 게시 직전에 확인한다.
     */
    @Column(name = "test_job", nullable = false)
    @Builder.Default
    private Boolean testJob = false;

    /** AS가 ASM 게시(publish/republish)를 마지막으로 요청한 시각(V135). 플랫폼별 burst 가드가 센다. */
    @Column(name = "publish_requested_at")
    private Instant publishRequestedAt;

    @CreatedDate
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @LastModifiedDate
    @Column(nullable = false)
    private Instant updatedAt;

    /**
     * Apply remote job state to this entity
     */
    public void applyRemote(String localStatus, String remoteStatus, String remotePhase, Double remoteProgress,
                           String remoteArtifacts, String remotePublications) {
        this.status = localStatus;
        if (remoteStatus != null && !remoteStatus.isBlank()) this.remoteStatus = remoteStatus;
        if (remotePhase != null && !remotePhase.isBlank()) {
            this.remotePhase = remotePhase;
            this.phase = remotePhase.length() > 20 ? remotePhase.substring(0, 20) : remotePhase;
        }
        if (remoteProgress != null) this.progress = remoteProgress;
        if (remoteArtifacts != null) this.artifacts = remoteArtifacts;
        if (remotePublications != null) this.publications = remotePublications;
        this.pollFailCount = 0;
        this.lastPolledAt = Instant.now();
    }

    /** True when ASM already returned render artifacts (preview usable without further poll). */
    public boolean hasArtifacts() {
        if (artifacts == null) {
            return false;
        }
        String trimmed = artifacts.trim();
        return !trimmed.isEmpty() && !"null".equalsIgnoreCase(trimmed) && !"[]".equals(trimmed)
                && !"{}".equals(trimmed);
    }

    /**
     * Mark a polling attempt failure with detail message.
     * If fail count reaches 5, mark job as STALE — unless artifacts already exist
     * (ASM outage must not erase a completed READY preview).
     */
    public void markPollFailure(String detail) {
        this.pollFailCount++;
        this.lastPolledAt = Instant.now();
        this.errorMessage = "Poll failure #" + this.pollFailCount + ": " + detail;
        if (this.pollFailCount >= 5) {
            if (hasArtifacts()) {
                this.status = "READY";
            } else {
                this.status = "STALE";
            }
        }
    }
}
