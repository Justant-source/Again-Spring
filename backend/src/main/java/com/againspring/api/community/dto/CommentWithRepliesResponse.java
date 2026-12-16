package com.againspring.api.community.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;

/**
 * 댓글 + 대댓글 응답 DTO
 */
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
public class CommentWithRepliesResponse {

    private Long id;

    private String authorId;

    private String authorNickname;

    private String body;

    private Long likeCount;

    private Boolean isLiked;

    private Instant createdAt;

    private List<CommentResponse> replies;

    private Boolean isAuthor;

    private Boolean isPartner;

    /** 요청자가 이 댓글의 작성자인지 — 수정·삭제 버튼 노출 판단용 */
    private Boolean isMine;

    /** 댓글 작성자가 이 글에 투표한 쪽 ("AUTHOR" | "PARTNER" | null). null도 키로 내보낸다. 기준 시각 이전 댓글·미투표는 null */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    private String voteSide;
}

