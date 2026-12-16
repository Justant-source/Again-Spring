package com.againspring.service.community;

import com.againspring.domain.community.PostComment;
import com.againspring.domain.community.Vote;
import com.againspring.domain.community.VoteOption;
import com.againspring.repository.community.VoteOptionRepository;
import com.againspring.repository.community.VoteRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * 댓글 작성자가 그 글에 한 투표 쪽("AUTHOR" | "PARTNER")을 댓글 응답에 실어 준다.
 *
 * <ul>
 *   <li>공개 기준 시각 {@code community.comment-vote-side-from}(env {@code COMMENT_VOTE_SIDE_FROM}, ISO-8601 UTC)
 *       이전에 작성된 댓글은 항상 null — 투표 사실이 남에게 보이는 변화를 배포 이후 댓글에만 적용한다.</li>
 *   <li>env가 비어 있으면 DB를 조회하지 않고 항상 null.</li>
 *   <li>투표 선택지 orderIdx 0 = 작성자, 1 = 상대방 (PostComposeService 생성 규칙).</li>
 *   <li>목록 단위 호출 1회당 투표 조회 1회(댓글마다 조회하지 않는다).</li>
 * </ul>
 */
@Component
public class CommentVoteSideResolver {

    static final String AUTHOR = "AUTHOR";
    static final String PARTNER = "PARTNER";

    private final VoteRepository voteRepository;
    private final VoteOptionRepository voteOptionRepository;
    private final Instant cutoff;

    public CommentVoteSideResolver(
            VoteRepository voteRepository,
            VoteOptionRepository voteOptionRepository,
            @Value("${community.comment-vote-side-from:}") String cutoffRaw) {
        this.voteRepository = voteRepository;
        this.voteOptionRepository = voteOptionRepository;
        this.cutoff = parseCutoff(cutoffRaw);
    }

    /** 빈 값이면 null(비공개). 형식이 틀리면 기동 시 실패 — 조용히 전부 숨기지 않는다. */
    static Instant parseCutoff(String raw) {
        if (raw == null || raw.isBlank()) return null;
        try {
            return Instant.parse(raw.trim());
        } catch (java.time.format.DateTimeParseException e) {
            throw new IllegalArgumentException("COMMENT_VOTE_SIDE_FROM must be ISO-8601 UTC instant: " + raw, e);
        }
    }

    /**
     * @return commentId → "AUTHOR"/"PARTNER". 표시 대상이 아니거나 투표가 없는 댓글은 키가 없다.
     */
    public Map<Long, String> resolve(String postId, Collection<PostComment> comments) {
        if (cutoff == null || comments == null || comments.isEmpty()) return Map.of();

        List<PostComment> eligible = comments.stream()
                .filter(c -> c.getCreatedAt() != null && !c.getCreatedAt().isBefore(cutoff))
                .toList();
        if (eligible.isEmpty()) return Map.of();

        Set<String> voterIds = eligible.stream()
                .map(PostComment::getAuthorId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        if (voterIds.isEmpty()) return Map.of();

        Map<Long, Integer> orderByOption = voteOptionRepository.findByPostIdOrderByOrderIdx(postId).stream()
                .collect(Collectors.toMap(VoteOption::getId, VoteOption::getOrderIdx, (a, b) -> a));

        Map<String, String> sideByVoter = new HashMap<>();
        for (Vote vote : voteRepository.findByPostIdAndVoterUserIdIn(postId, voterIds)) {
            String side = sideOf(orderByOption.get(vote.getOptionId()));
            if (side != null && vote.getVoterUserId() != null) {
                sideByVoter.put(vote.getVoterUserId(), side);
            }
        }

        Map<Long, String> result = new HashMap<>();
        for (PostComment comment : eligible) {
            String side = sideByVoter.get(comment.getAuthorId());
            if (side != null) result.put(comment.getId(), side);
        }
        return result;
    }

    private static String sideOf(Integer orderIdx) {
        if (orderIdx == null) return null;
        if (orderIdx == 0) return AUTHOR;
        if (orderIdx == 1) return PARTNER;
        return null;
    }
}
