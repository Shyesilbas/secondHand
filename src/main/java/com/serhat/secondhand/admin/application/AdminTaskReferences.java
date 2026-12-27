package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.admin.entity.AdminTask;
import com.serhat.secondhand.admin.entity.AdminTaskStatus;

import java.util.List;
import java.util.Set;

/** Values of {@code admin_tasks.reference_type}: the kind of record a task was opened for. */
public final class AdminTaskReferences {

    public static final String REF_APPEAL = "COMPLAINT_APPEAL";
    public static final String REF_COMPLAINT = "COMPLAINT";
    public static final String REF_SUPPORT = "SUPPORT_REQUEST";
    public static final String REF_SANCTION_APPROVAL = "SANCTION_APPROVAL";

    /** Tasks of these kinds close only through their record's decision. */
    static final Set<String> RECORD_BACKED = Set.of(REF_APPEAL, REF_COMPLAINT, REF_SUPPORT, REF_SANCTION_APPROVAL);

    static final List<AdminTaskStatus> UNCLOSED = List.of(AdminTaskStatus.OPEN, AdminTaskStatus.IN_PROGRESS);

    private AdminTaskReferences() {
    }

    static boolean isRecordBacked(AdminTask task) {
        return task.getReferenceType() != null && RECORD_BACKED.contains(task.getReferenceType());
    }
}
