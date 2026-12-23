package com.serhat.secondhand.email;

import com.serhat.secondhand.email.application.EmailTemplate;
import com.serhat.secondhand.email.application.EmailTemplateService;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;

import java.util.HashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class ModerationEmailTemplatesTest {

    private static final EmailTemplateService RENDERER = EmailTestSupport.renderer();

    private static String render(EmailTemplate template, Map<String, Object> vars) {
        return RENDERER.render(template, vars);
    }

    private static Map<String, Object> fullVariables() {
        Map<String, Object> vars = new HashMap<>();
        vars.put("userName", "Ayse");
        vars.put("complaintId", "c-123");
        vars.put("targetLabel", "Bisiklet");
        vars.put("reason", "SPAM");
        vars.put("eligibleAt", "13.11.2026 16:00");
        vars.put("resolvedAt", "13.11.2026 17:00");
        vars.put("adminNotes", "Aura note");
        vars.put("violation", "HARASSMENT");
        vars.put("listingTitle", "Bisiklet");
        vars.put("bannedUntil", "20.11.2026 18:30");
        vars.put("warningCount", 2);
        vars.put("warningThreshold", 3);
        vars.put("appealDeadline", "20.11.2026 18:30");
        vars.put("approved", true);
        vars.put("penaltyReversed", true);
        vars.put("explanation", "Aura appeal note");
        return vars;
    }

    @ParameterizedTest
    @EnumSource(value = EmailTemplate.class, names = {
            "COMPLAINT_SUBMITTED", "COMPLAINT_RESOLVED", "COMPLAINT_DISMISSED",
            "MODERATION_WARNING", "LISTING_SUSPENDED", "TEMP_BAN", "PERM_BAN", "APPEAL_OUTCOME"
    })
    void everyTemplateRendersWithComplaintId(EmailTemplate template) {
        assertThat(render(template, fullVariables())).contains("c-123");
    }

    @ParameterizedTest
    @EnumSource(value = EmailTemplate.class, names = {
            "COMPLAINT_SUBMITTED", "COMPLAINT_RESOLVED", "COMPLAINT_DISMISSED",
            "MODERATION_WARNING", "LISTING_SUSPENDED", "TEMP_BAN", "PERM_BAN", "APPEAL_OUTCOME"
    })
    void everyTemplateRendersWithOnlyRequiredVariables(EmailTemplate template) {
        Map<String, Object> vars = new HashMap<>();
        vars.put("userName", "Ayse");
        vars.put("complaintId", "c-123");
        vars.put("approved", false);
        vars.put("penaltyReversed", false);
        assertThat(render(template, vars)).contains("c-123").doesNotContain("Aura Güvenlik Raporu");
    }

    @Test
    void auraNotesAreHtmlEscaped() {
        Map<String, Object> vars = fullVariables();
        vars.put("adminNotes", "<script>alert(1)</script>");
        String html = render(EmailTemplate.COMPLAINT_RESOLVED, vars);
        assertThat(html).doesNotContain("<script>").contains("&lt;script&gt;");
    }

    @Test
    void tempBanShowsRestrictionEnd() {
        assertThat(render(EmailTemplate.TEMP_BAN, fullVariables())).contains("20.11.2026 18:30");
    }
}
