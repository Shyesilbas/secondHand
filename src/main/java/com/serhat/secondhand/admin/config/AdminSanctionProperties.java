package com.serhat.secondhand.admin.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

import java.time.Duration;

/** Admin sanction rules ({@code app.admin.sanction.*}). */
@Getter
@Setter
@Configuration
@ConfigurationProperties(prefix = "app.admin.sanction")
public class AdminSanctionProperties {

    /** An admin account block waits for a second admin before it takes effect. */
    private boolean secondApproval = true;

    /** Target time for the approval task; becomes its {@code dueAt}. */
    private Duration approvalWindow = Duration.ofHours(4);

    /** Earlier sanctions inside this window count as repeat offences for the policy. */
    private Duration repeatWindow = Duration.ofDays(180);
}
