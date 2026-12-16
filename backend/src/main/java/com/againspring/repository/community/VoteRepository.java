package com.againspring.repository.community;

import com.againspring.domain.community.Vote;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

/**
 * 투표 저장소 (V17 커뮤니티)
 */
@Repository
public interface VoteRepository extends JpaRepository<Vote, Long> {

    /**
     * 포스트 및 선택지별 투표 수
     */
    Long countByPostIdAndOptionId(String postId, Long optionId);

    Long countByPostId(String postId);

    /**
     * 포스트 및 선택지별 투표 수 (사람/AI 분리)
     */
    @Query("""
            SELECT new com.againspring.service.community.VoteCountBreakdown(
                COALESCE(SUM(CASE WHEN u.synthetic = false THEN 1L ELSE 0L END), 0L),
                COALESCE(SUM(CASE WHEN u.synthetic = true THEN 1L ELSE 0L END), 0L)
            )
            FROM Vote v
            LEFT JOIN User u ON v.voterUserId = u.id
            WHERE v.postId = :postId AND v.optionId = :optionId
            """)
    com.againspring.service.community.VoteCountBreakdown countByPostIdAndOptionIdWithBreakdown(@Param("postId") String postId, @Param("optionId") Long optionId);

    /**
     * 포스트 전체 인간 투표 수
     */
    @Query("""
            SELECT COALESCE(COUNT(v), 0)
            FROM Vote v
            LEFT JOIN User u ON v.voterUserId = u.id
            WHERE v.postId = :postId AND u.synthetic = false
            """)
    long countHumanVotesByPostId(@Param("postId") String postId);

    /**
     * 포스트 및 투표자별 투표 조회
     */
    Optional<Vote> findByPostIdAndVoterUserId(String postId, String voterUserId);

    /**
     * 포스트 및 투표자별 투표 존재 여부
     */
    boolean existsByPostIdAndVoterUserId(String postId, String voterUserId);

    /**
     * 사용자가 투표한 모든 Vote (최신순)
     */
    List<Vote> findByVoterUserIdOrderByCreatedAtDesc(String voterUserId);

    /**
     * 투표 취소 — 포스트+투표자 기준 삭제
     */
    void deleteByPostIdAndVoterUserId(String postId, String voterUserId);

    /**
     * 여러 포스트에 대한 특정 사용자의 투표 일괄 조회 (피드 목록용)
     */
    List<Vote> findByVoterUserIdAndPostIdIn(String voterUserId, List<String> postIds);

    /** 포스트 안에서 여러 투표자의 투표 일괄 조회 (댓글 목록 voteSide용, 목록당 1회) */
    List<Vote> findByPostIdAndVoterUserIdIn(String postId, java.util.Collection<String> voterUserIds);

    /** 특정 사용자의 투표 수 */
    long countByVoterUserId(String voterUserId);

    /**
     * 특정 시간 범위의 투표 수 (일별 집계용)
     */
    long countByCreatedAtBetween(Instant from, Instant to);
}
