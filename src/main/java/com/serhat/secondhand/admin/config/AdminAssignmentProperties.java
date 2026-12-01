package com.serhat.secondhand.admin.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

import java.time.Duration;

/** Task routing rules for the admin queue ({@code app.admin.assignment.*}). */
@Getter
@Setter
@Configuration
@ConfigurationProperties(prefix = "app.admin.assignment")
public class AdminAssignmentProperties {

    /** Unclosed (OPEN assigned + IN_PROGRESS) tasks an AVAILABLE admin may hold before auto-assignment skips them. */
    private int maxActiveTasksPerAdmin = 5;

    /** Target response time for a support request; becomes the task's {@code dueAt}. */
    private Duration supportResponseWindow = Duration.ofHours(24);
}
