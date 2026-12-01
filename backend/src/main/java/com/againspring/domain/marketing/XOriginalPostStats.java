package com.againspring.domain.marketing;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

/**
 * Engagement snapshot of one X story-scoop original (and its link self-reply).
 * Append-only: one row per collect attempt. Originals have no {@code marketing_job}, so they
 * cannot live in {@code marketing_publication_stats}.
 */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "x_original_post_stats", indexes = {
    @Index(name = "idx_xops_action_collected", columnList = "action_id, collected_at"),
    @Index(name = "idx_xops_collected", columnList = "collected_at")
})
public class XOriginalPostStats {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** {@code x_ops_action.id} of the ORIGINAL row. */
    @Column(name = "action_id", nullable = false)
    private Long actionId;

    @Column(name = "post_id", nullable = false, length = 32)
    private String postId;

    @Column(name = "tweet_id", nullable = false, length = 64)
    private String tweetId;

    @Column(name = "link_tweet_id", length = 64)
    private String linkTweetId;

    @Column(name = "collected_at", nullable = false)
    private Instant collectedAt;

    @Column(name = "metrics_json", nullable = false, columnDefinition = "JSON")
    private String metricsJson;

    /** Null when the original has no link self-reply. */
    @Column(name = "link_metrics_json", columnDefinition = "JSON")
    private String linkMetricsJson;

    @Column(nullable = false)
    @Builder.Default
    private Boolean partial = true;

    @Column(name = "error_message", length = 500)
    private String errorMessage;

    @Column(name = "created_at", nullable = false, updatable = false)
    @Builder.Default
    private Instant createdAt = Instant.now();
}
