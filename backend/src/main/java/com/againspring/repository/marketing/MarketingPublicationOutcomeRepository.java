package com.againspring.repository.marketing;

import com.againspring.domain.marketing.MarketingPublicationOutcome;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;

@Repository
public interface MarketingPublicationOutcomeRepository extends JpaRepository<MarketingPublicationOutcome, Long> {

    boolean existsByJobIdAndPlatform(Long jobId, String platform);

    // 아래 조회는 전부 excluded=false만 본다(V133: 테스트 오게시 등 오염 표본 제외).

    /** 기준선: 해당 플랫폼에서 이 게시 이전에 채점된 최근 30건. */
    List<MarketingPublicationOutcome> findTop30ByPlatformAndStatusAndExcludedFalseAndPublishedAtBeforeOrderByPublishedAtDesc(
        String platform, String status, Instant publishedAt);

    List<MarketingPublicationOutcome> findByStatusAndExcludedFalseAndPublishedAtGreaterThanEqual(String status, Instant since);

    List<MarketingPublicationOutcome> findByPlatformAndStatusAndExcludedFalseAndPublishedAtGreaterThanEqual(
        String platform, String status, Instant since);
}
