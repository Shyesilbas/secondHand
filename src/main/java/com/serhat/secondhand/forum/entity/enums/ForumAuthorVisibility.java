package com.serhat.secondhand.forum.entity.enums;

public enum ForumAuthorVisibility {
    ANONYMOUS,
    DISPLAY_NAME,
    FULL_NAME;

    /** The author id a viewer may see: null for an anonymous post, unless the viewer wrote it. */
    public Long authorIdFor(Long authorId, Long viewerUserId) {
        return this == ANONYMOUS && !authorId.equals(viewerUserId) ? null : authorId;
    }
}
