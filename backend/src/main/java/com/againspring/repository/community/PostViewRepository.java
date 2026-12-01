package com.againspring.repository.community;

import com.againspring.domain.community.PostView;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface PostViewRepository extends JpaRepository<PostView, Long> {

    boolean existsByPostIdAndDeviceId(String postId, String deviceId);

    /**
     * 사연의 실조회 수 — 조회자 분류가 사람(HUMAN_*)인 행만 센다.
     * ASM 캡처(BOT_SELF)·링크 검사기·합성 조회·분류하지 못한 행(NULL)은 빠진다.
     */
    @Query("SELECT COUNT(v) FROM PostView v WHERE v.postId = :postId AND v.viewerClass LIKE 'HUMAN%'")
    long countHumanViews(@Param("postId") String postId);
}
