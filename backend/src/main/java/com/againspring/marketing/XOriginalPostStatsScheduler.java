package com.againspring.marketing;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Instant;

/**
 * Daily 07:10 KST — X story-scoop original stats. Runs after the 06:30 job-based collect so two
 * Playwright scrapes do not share the X session at once, and before the 08:00 outbound window.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class XOriginalPostStatsScheduler {

    private final XOriginalPostStatsCollector collector;

    @Scheduled(cron = "0 10 7 * * *", zone = "Asia/Seoul")
    public void collectDaily() {
        try {
            collector.collectScheduled(Instant.now());
        } catch (Exception e) {
            log.warn("[x-original-stats] scheduled collect failed: {}", e.getMessage());
        }
    }
}
