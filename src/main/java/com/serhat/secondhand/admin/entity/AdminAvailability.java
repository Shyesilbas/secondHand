package com.serhat.secondhand.admin.entity;

/** Work state an admin selects in the panel; drives task auto-assignment. */
public enum AdminAvailability {
    /** Ready for new work: the assignment engine routes open tasks here up to the per-admin limit. */
    AVAILABLE,
    /** Busy with current work: keeps assigned tasks but receives no new auto-assignments. */
    ON_TASK,
    /** Not working (also set on logout): unclaimed assigned tasks return to the pool. */
    AWAY
}
