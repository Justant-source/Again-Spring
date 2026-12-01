package com.againspring.domain.community;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "post_views",
        uniqueConstraints = @UniqueConstraint(columnNames = {"post_id", "device_id"}))
public class PostView {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "post_id", nullable = false, length = 32)
    private String postId;

    @Column(name = "device_id", nullable = false, length = 64)
    private String deviceId;

    /**
     * 조회자 분류(VisitorClass.name()). 조회 요청의 UA·국가로 기록 시점에 정한다.
     * NULL = 분류하지 못한 행(합성 조회, V134 이전 행 중 짝이 되는 방문 행이 없는 것).
     * "실조회"는 이 값이 HUMAN_* 인 행만 센다.
     */
    @Column(name = "viewer_class", length = 32)
    private String viewerClass;

    @Column(name = "viewed_at", nullable = false, updatable = false)
    private Instant viewedAt;

    @PrePersist
    void prePersist() {
        viewedAt = Instant.now();
    }
}
