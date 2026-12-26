package com.serhat.secondhand.forum;

import com.serhat.secondhand.forum.entity.ForumComment;
import com.serhat.secondhand.forum.entity.ForumThread;
import com.serhat.secondhand.forum.entity.enums.ForumAuthorVisibility;
import com.serhat.secondhand.forum.mapper.ForumCommentMapper;
import com.serhat.secondhand.forum.mapper.ForumThreadMapper;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ForumAuthorPrivacyTest {

    private static final Long AUTHOR = 5L;
    private static final Long OTHER = 9L;

    private final ForumThreadMapper threadMapper = new ForumThreadMapper();
    private final ForumCommentMapper commentMapper = new ForumCommentMapper();

    @Test
    void anonymousAuthorIdIsHiddenFromGuestsAndOtherMembers() {
        ForumThread thread = thread(ForumAuthorVisibility.ANONYMOUS);
        ForumComment comment = comment(ForumAuthorVisibility.ANONYMOUS);

        assertThat(threadMapper.toDto(thread, null, null).userId()).isNull();
        assertThat(threadMapper.toDto(thread, OTHER, null).userId()).isNull();
        assertThat(commentMapper.toDto(comment, null, null).userId()).isNull();
        assertThat(commentMapper.toDto(comment, OTHER, null).userId()).isNull();
    }

    @Test
    void anonymousAuthorStillSeesOwnId() {
        assertThat(threadMapper.toDto(thread(ForumAuthorVisibility.ANONYMOUS), AUTHOR, null).userId()).isEqualTo(AUTHOR);
        assertThat(commentMapper.toDto(comment(ForumAuthorVisibility.ANONYMOUS), AUTHOR, null).userId()).isEqualTo(AUTHOR);
    }

    @Test
    void namedAuthorIdIsVisible() {
        assertThat(threadMapper.toDto(thread(ForumAuthorVisibility.DISPLAY_NAME), null, null).userId()).isEqualTo(AUTHOR);
        assertThat(commentMapper.toDto(comment(ForumAuthorVisibility.FULL_NAME), null, null).userId()).isEqualTo(AUTHOR);
    }

    private static ForumThread thread(ForumAuthorVisibility visibility) {
        return ForumThread.builder().id(10L).userId(AUTHOR).authorVisibility(visibility).build();
    }

    private static ForumComment comment(ForumAuthorVisibility visibility) {
        return ForumComment.builder().id(20L).threadId(10L).userId(AUTHOR).authorVisibility(visibility).build();
    }
}
