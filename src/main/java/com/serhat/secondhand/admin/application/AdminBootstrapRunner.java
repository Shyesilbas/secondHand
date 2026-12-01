package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.admin.entity.AdminDepartment;
import com.serhat.secondhand.admin.entity.AdminStatus;
import com.serhat.secondhand.admin.repository.AdminAccountRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Year;

/**
 * Seeds the first bootstrap admin account (ADM-YYYY-0001) on startup when the {@code admins} table is empty.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class AdminBootstrapRunner {

    private final AdminAccountRepository adminAccountRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.admin.bootstrap.email:admin@secondhand.local}")
    private String bootstrapEmail;

    @Value("${app.admin.bootstrap.password:AdminPass123!}")
    private String bootstrapPassword;

    @Value("${app.admin.bootstrap.full-name:Platform Admin}")
    private String bootstrapFullName;

    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void bootstrapIfEmpty() {
        if (adminAccountRepository.count() > 0) {
            return;
        }
        if (bootstrapEmail == null || bootstrapEmail.isBlank() || bootstrapPassword == null || bootstrapPassword.isBlank()) {
            log.warn("admins table is empty and bootstrap credentials are blank; skipping admin bootstrap");
            return;
        }
        long seq = adminAccountRepository.nextAdminNoSequence();
        String adminNo = String.format("ADM-%d-%04d", Year.now().getValue(), seq);
        AdminAccount admin = AdminAccount.builder()
                .adminNo(adminNo)
                .email(bootstrapEmail.trim().toLowerCase())
                .passwordHash(passwordEncoder.encode(bootstrapPassword))
                .fullName(bootstrapFullName)
                .department(AdminDepartment.OPERATIONS)
                .title("Super Administrator")
                .status(AdminStatus.ACTIVE)
                .build();
        adminAccountRepository.save(admin);
        log.info("Bootstrapped initial admin account: adminNo={}, email={}", adminNo, admin.getEmail());
    }
}
