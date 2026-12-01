package com.againspring.marketing;

import com.againspring.domain.marketing.MarketingJob;
import com.againspring.repository.marketing.MarketingJobRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * ASM 게시 요청 직전의 마지막 관문. {@link MarketingJobService}의 publish/republish가 모두 여기를 지난다.
 *
 * <ol>
 *   <li><b>테스트 잡 차단</b> — {@code test_job=1}이면 어떤 경로(자동 트리거·게시 승인·게시 재시도)로도
 *       게시하지 않는다. 2026-11-21 테스트 잡의 자동 재시도 자식 7건이 31분 안에 YouTube에 실게시된 사고의
 *       재발 방지(커밋 3d7cca25는 autoPublish 승계만 고쳤다).</li>
 *   <li><b>플랫폼별 burst 상한</b> — 최근 {@code window-minutes}분 안에 같은 플랫폼으로 게시 요청한 잡이
 *       {@code max-per-window}건 이상이면 이번 요청을 보류한다(잡은 READY 그대로, 다음 폴링에서 재시도).</li>
 * </ol>
 *
 * <p>{@code as-gated=true}(기본)이면 ASM에 {@code auto_publish=false}로 잡을 만들어 ASM이 READY 직후 스스로
 * 게시하지 않게 하고, AS 폴링(15초)이 이 관문을 거쳐 게시를 트리거한다. false면 예전처럼 ASM이 자동 게시하고
 * burst 상한은 AS가 트리거하는 게시(수동 승인·재시도)에만 걸린다.
 */
@Slf4j
@Component
public class MarketingPublishGuard {

    static final String X_THREAD = "x_thread";

    private final MarketingJobRepository marketingJobRepository;
    private final ObjectMapper objectMapper;

    @Value("${marketing.publish-guard.as-gated:true}")
    private boolean asGated = true;

    @Value("${marketing.publish-guard.burst.enabled:true}")
    private boolean burstEnabled = true;

    @Value("${marketing.publish-guard.burst.window-minutes:60}")
    private int windowMinutes = 60;

    @Value("${marketing.publish-guard.burst.max-per-window:3}")
    private int maxPerWindow = 3;

    @Value("${marketing.publish-guard.burst.x-thread-max-per-window:4}")
    private int xThreadMaxPerWindow = 4;

    public MarketingPublishGuard(MarketingJobRepository marketingJobRepository, ObjectMapper objectMapper) {
        this.marketingJobRepository = marketingJobRepository;
        this.objectMapper = objectMapper;
    }

    /** true면 ASM에 auto_publish=false로 보내고 AS가 이 관문을 거쳐 게시를 트리거한다. */
    public boolean isAsGated() {
        return asGated;
    }

    /**
     * 게시해도 되는지 확인한다. 막히면 {@link MarketingPublishBlockedException}.
     *
     * @param job 게시하려는 잡(targets JSON 포함)
     * @param now 기준 시각
     */
    public void assertPublishable(MarketingJob job, Instant now) {
        if (job == null) {
            throw new IllegalArgumentException("job is null");
        }
        if (Boolean.TRUE.equals(job.getTestJob())) {
            log.warn("[publish-guard] TEST_JOB blocked job={} post={} requestedBy={}",
                job.getId(), job.getPostId(), job.getRequestedBy());
            throw new MarketingPublishBlockedException(MarketingPublishBlockedException.Reason.TEST_JOB, null,
                "Test (render-only) marketing job " + job.getId() + " can never be published");
        }
        if (!burstEnabled || windowMinutes <= 0) {
            return;
        }
        Instant since = now.minus(Duration.ofMinutes(windowMinutes));
        for (String platform : platforms(job)) {
            int cap = capFor(platform);
            if (cap <= 0) {
                continue;
            }
            long recent = marketingJobRepository.countPublishRequestsSince(platform, since);
            if (recent >= cap) {
                log.warn("[publish-guard] BURST held job={} platform={} recent={} cap={}/{}m",
                    job.getId(), platform, recent, cap, windowMinutes);
                throw new MarketingPublishBlockedException(MarketingPublishBlockedException.Reason.BURST, platform,
                    "Publish burst cap reached for " + platform + ": " + recent + " publishes in last "
                        + windowMinutes + " min (cap " + cap + ")");
            }
        }
    }

    int capFor(String platform) {
        return X_THREAD.equals(platform) ? xThreadMaxPerWindow : maxPerWindow;
    }

    private Set<String> platforms(MarketingJob job) {
        Set<String> out = new LinkedHashSet<>();
        String raw = job.getTargets();
        if (raw == null || raw.isBlank()) {
            return out;
        }
        try {
            List<String> targets = objectMapper.readValue(raw, new TypeReference<List<String>>() {});
            if (targets != null) {
                for (String t : targets) {
                    if (t != null && !t.isBlank()) {
                        out.add(t.trim().toLowerCase(Locale.ROOT));
                    }
                }
            }
        } catch (Exception e) {
            log.warn("[publish-guard] cannot read targets of job {}: {}", job.getId(), e.getMessage());
        }
        return out;
    }
}
