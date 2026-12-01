package com.againspring.api.admin.dto;

import com.againspring.domain.marketing.MarketingJob;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Response DTO for marketing job
 */
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class JobResponse {

    private Long id;
    private String remoteJobId;
    private String postId;
    private String status;
    private String phase;
    private String remoteStatus;
    private String remotePhase;
    private Double progress;
    private List<String> targets;
    private Boolean autoPublish;
    /** 테스트(렌더 전용) 잡 — 게시 승인·게시 재시도가 409로 거부된다(V135). */
    private Boolean testJob;
    private Map<String, Object> artifacts;
    private List<Map<String, Object>> publications;
    private String errorMessage;
    private String failureCode;
    private String failureStage;
    private Boolean retryable;
    private String errorSummary;
    private Map<String, Object> generationDiagnostics;
    private Long actualDurationMs;
    private Long retryOfJobId;
    private Integer generationAttempt;
    private String processingDetail;
    private Instant waitingExternalSince;
    private Instant slaBreachedAt;
    private String requestedBy;
    private Integer pollFailCount;
    private Instant lastPolledAt;
    private Instant createdAt;
    private Instant updatedAt;
    private String renderProfile;
    /** 훅 규칙 버전(v1 = 태그 없음). */
    private String hookRule;
    /** 포맷 실험 arm 키(실험 비대상이면 null). */
    private String formatArm;

    /**
     * Convert MarketingJob entity to response DTO
     */
    public static JobResponse from(MarketingJob job) {
        ObjectMapper mapper = new ObjectMapper();

        List<String> targets = null;
        Map<String, Object> artifacts = null;
        List<Map<String, Object>> publications = null;
        Map<String, Object> generationDiagnostics = null;

        try {
            if (job.getTargets() != null) {
                targets = mapper.readValue(job.getTargets(), new TypeReference<List<String>>() {});
            }
            if (job.getArtifacts() != null) {
                artifacts = mapper.readValue(job.getArtifacts(), new TypeReference<Map<String, Object>>() {});
            }
            if (job.getPublications() != null) {
                publications = mapper.readValue(job.getPublications(), new TypeReference<List<Map<String, Object>>>() {});
            }
            if (job.getGenerationDiagnostics() != null) {
                generationDiagnostics = mapper.readValue(job.getGenerationDiagnostics(), new TypeReference<Map<String, Object>>() {});
            }
        } catch (Exception e) {
            // Log or handle JSON parsing errors
        }

        String profile = job.getRenderProfile();
        if (profile == null) {
            profile = "marketing_fast";  // Default for legacy jobs (NULL in DB)
        }

        return JobResponse.builder()
            .id(job.getId())
            .remoteJobId(job.getRemoteJobId())
            .postId(job.getPostId())
            .status(job.getStatus())
            .phase(job.getPhase())
            .remoteStatus(job.getRemoteStatus())
            .remotePhase(job.getRemotePhase())
            .progress(job.getProgress())
            .targets(targets)
            .autoPublish(job.getAutoPublish())
            .testJob(job.getTestJob())
            .artifacts(artifacts)
            .publications(publications)
            .errorMessage(job.getErrorMessage())
            .failureCode(job.getFailureCode())
            .failureStage(job.getFailureStage())
            .retryable(job.getRetryable())
            .errorSummary(job.getErrorSummary())
            .generationDiagnostics(generationDiagnostics)
            .actualDurationMs(job.getActualDurationMs())
            .retryOfJobId(job.getRetryOfJobId())
            .generationAttempt(job.getGenerationAttempt())
            .processingDetail(job.getProcessingDetail())
            .waitingExternalSince(job.getWaitingExternalSince())
            .slaBreachedAt(job.getSlaBreachedAt())
            .requestedBy(job.getRequestedBy())
            .pollFailCount(job.getPollFailCount())
            .lastPolledAt(job.getLastPolledAt())
            .createdAt(job.getCreatedAt())
            .updatedAt(job.getUpdatedAt())
            .renderProfile(profile)
            .hookRule(job.getHookRule() == null ? "v1" : job.getHookRule())
            .formatArm(job.getFormatArm())
            .build();
    }
}
