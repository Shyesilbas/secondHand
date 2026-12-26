package com.serhat.secondhand.forum.mapper;

import com.serhat.secondhand.forum.dto.ForumCommentDto;
import com.serhat.secondhand.forum.entity.ForumComment;
import com.serhat.secondhand.forum.entity.enums.ForumReactionType;
import org.springframework.stereotype.Component;

@Component
public class ForumCommentMapper {

    /** {@code viewerUserId} is null for a guest; an anonymous author's id is only sent back to that author. */
    public ForumCommentDto toDto(ForumComment comment, Long viewerUserId, ForumReactionType viewerReaction) {
        if (comment == null) return null;
        return new ForumCommentDto(
                comment.getId(),
                comment.getThreadId(),
                comment.getAuthorVisibility().authorIdFor(comment.getUserId(), viewerUserId),
                comment.getAuthorVisibility(),
                comment.getAuthorDisplayName(),
                comment.getParentCommentId(),
                comment.getContent(),
                comment.getTotalLikes(),
                comment.getTotalDislikes(),
                comment.getCreatedAt(),
                comment.getUpdatedAt(),
                comment.getVersion(),
                viewerReaction
        );
    }
}

