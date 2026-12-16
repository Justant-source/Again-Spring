package com.againspring.service.community;

import com.againspring.domain.community.PostComment;
import com.againspring.domain.community.Vote;
import com.againspring.domain.community.VoteOption;
import com.againspring.repository.community.VoteOptionRepository;
import com.againspring.repository.community.VoteRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@DisplayName("CommentVoteSideResolver — 댓글 작성자의 투표 쪽 공개")
class CommentVoteSideResolverTest {

    private static final String POST_ID = "post_abc";
    private static final String CUTOFF = "2026-01-01T00:00:00Z";
    private static final Instant AFTER = Instant.parse("2026-06-01T00:00:00Z");
    private static final Instant BEFORE = Instant.parse("2025-06-01T00:00:00Z");

    @Mock private VoteRepository voteRepository;
    @Mock private VoteOptionRepository voteOptionRepository;

    private void stubOptions() {
        when(voteOptionRepository.findByPostIdOrderByOrderIdx(POST_ID)).thenReturn(List.of(
                VoteOption.builder().id(10L).postId(POST_ID).label("작성자").orderIdx(0).build(),
                VoteOption.builder().id(11L).postId(POST_ID).label("상대방").orderIdx(1).build()));
    }

    private static Vote vote(String voter, long optionId) {
        return Vote.builder().postId(POST_ID).voterUserId(voter).optionId(optionId).build();
    }

    private static PostComment comment(long id, String authorId, Instant createdAt) {
        return PostComment.builder().id(id).postId(POST_ID).authorId(authorId).body("b").createdAt(createdAt).build();
    }

    private CommentVoteSideResolver resolver(String cutoff) {
        return new CommentVoteSideResolver(voteRepository, voteOptionRepository, cutoff);
    }

    @Test
    @DisplayName("AUTHOR 투표(orderIdx 0)는 AUTHOR, PARTNER 투표(orderIdx 1)는 PARTNER")
    void authorAndPartnerVotes() {
        stubOptions();
        when(voteRepository.findByPostIdAndVoterUserIdIn(any(), anyCollection())).thenReturn(List.of(
                vote("u1", 10L), vote("u2", 11L)));

        var sides = resolver(CUTOFF).resolve(POST_ID, List.of(
                comment(1L, "u1", AFTER), comment(2L, "u2", AFTER)));

        assertThat(sides).containsEntry(1L, "AUTHOR").containsEntry(2L, "PARTNER");
    }

    @Test
    @DisplayName("투표하지 않은 댓글 작성자는 항목이 없다 (null)")
    void noVoteMeansNull() {
        stubOptions();
        when(voteRepository.findByPostIdAndVoterUserIdIn(any(), anyCollection())).thenReturn(List.of(vote("u1", 10L)));

        var sides = resolver(CUTOFF).resolve(POST_ID, List.of(comment(1L, "u1", AFTER), comment(2L, "u3", AFTER)));

        assertThat(sides).containsKey(1L).doesNotContainKey(2L);
    }

    @Test
    @DisplayName("기준 시각 이전에 작성된 댓글은 투표가 있어도 null")
    void beforeCutoffIsNull() {
        stubOptions();
        when(voteRepository.findByPostIdAndVoterUserIdIn(any(), anyCollection())).thenReturn(List.of(vote("u1", 10L)));

        var sides = resolver(CUTOFF).resolve(POST_ID, List.of(comment(1L, "u1", BEFORE), comment(2L, "u1", AFTER)));

        assertThat(sides).doesNotContainKey(1L).containsEntry(2L, "AUTHOR");
    }

    @Test
    @DisplayName("기준 시각과 정확히 같은 댓글은 표시 대상이다")
    void equalToCutoffIsIncluded() {
        stubOptions();
        when(voteRepository.findByPostIdAndVoterUserIdIn(any(), anyCollection())).thenReturn(List.of(vote("u1", 11L)));

        var sides = resolver(CUTOFF).resolve(POST_ID, List.of(comment(1L, "u1", Instant.parse(CUTOFF))));

        assertThat(sides).containsEntry(1L, "PARTNER");
    }

    @Test
    @DisplayName("env 미설정(빈 값)이면 DB를 조회하지 않고 항상 빈 결과")
    void unsetEnvAlwaysNull() {
        var sides = resolver("").resolve(POST_ID, List.of(comment(1L, "u1", AFTER)));

        assertThat(sides).isEmpty();
        verify(voteRepository, never()).findByPostIdAndVoterUserIdIn(any(), anyCollection());
    }

    @Test
    @DisplayName("대댓글도 같은 목록에 넣으면 동일 규칙으로 판정하고, 투표 조회는 1회")
    void repliesShareSingleVoteQuery() {
        stubOptions();
        when(voteRepository.findByPostIdAndVoterUserIdIn(any(), anyCollection())).thenReturn(List.of(
                vote("top", 10L), vote("reply", 11L)));

        var sides = resolver(CUTOFF).resolve(POST_ID, List.of(
                comment(1L, "top", AFTER), comment(2L, "reply", AFTER), comment(3L, "reply", BEFORE)));

        assertThat(sides).containsEntry(1L, "AUTHOR").containsEntry(2L, "PARTNER").doesNotContainKey(3L);
        verify(voteRepository, org.mockito.Mockito.times(1)).findByPostIdAndVoterUserIdIn(any(), anyCollection());
    }

    @Test
    @DisplayName("기준 시각 문자열이 ISO-8601이 아니면 기동 시 실패한다 (조용히 null 처리 금지)")
    void invalidCutoffFailsFast() {
        assertThatThrownBy(() -> resolver("2026-01-01"))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
