package com.serhat.secondhand.email;

import com.serhat.secondhand.complaint.ViolationCategory;
import com.serhat.secondhand.email.application.EmailTemplate;
import com.serhat.secondhand.email.application.EmailTemplateService;
import com.serhat.secondhand.email.application.EmailTexts;
import com.serhat.secondhand.order.application.event.OrderCancellationCause;
import com.serhat.secondhand.order.entity.enums.DeliveryMethod;
import com.serhat.secondhand.payment.entity.PaymentTransactionType;
import com.serhat.secondhand.user.domain.entity.enums.RestrictedAction;
import com.serhat.secondhand.user.domain.entity.enums.SanctionReasonCategory;
import org.junit.jupiter.params.provider.EnumSource;
import java.util.Arrays;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;

import java.io.IOException;
import java.net.URISyntaxException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Renders every email template through the shared layout. Guards the two things a template can get
 * wrong on its own: rows that print with nothing in them, and links to pages that do not exist.
 */
class EmailTemplatesRenderTest {

    /** Frontend routes an email may link to (see secondhand-frontend/src/common/constants/routes.js). */
    private static final List<String> KNOWN_ROUTES = List.of(
            "/listings", "/security", "/agreements", "/profile", "/profile/orders", "/profile/i-sold",
            "/offers", "/complaints", "/my-listings", "/my-showcases", "/payments", "/payment-methods", "/fees", "/restrictions");

    private static final Pattern HREF = Pattern.compile("href=\"([^\"]*)\"");
    private static final Pattern EMPTY_VALUE_CELL = Pattern.compile("<td class=\"value\">\\s*</td>");

    /** Thymeleaf prints a missing text key as {@code ??key_locale??}. */
    private static final String MISSING_TEXT = "??";
    private static final EmailTemplateService RENDERER = EmailTestSupport.renderer();

    private static String render(EmailTemplate template, Map<String, Object> vars) {
        return RENDERER.render(template, vars);
    }

    /** What every sender always fills in; everything else may be null. */
    private static Map<String, Object> minimalVariables() {
        Map<String, Object> vars = new HashMap<>();
        vars.put("userName", "Ayse");
        vars.put("code", "123456");
        vars.put("expiryMinutes", 3);
        vars.put("complaintId", "c-123");
        vars.put("approved", false);
        vars.put("penaltyReversed", false);
        vars.put("quantity", 1);
        vars.put("listingTitle", "Bisiklet");
        vars.put("totalPrice", "900,00 TRY");
        vars.put("amount", "1.000,00 TRY");
        vars.put("transactionType", "ITEM_PURCHASE");
        vars.put("transactionDate", "15.11.2026 14:22");
        vars.put("orderName", "#ORD-1");
        vars.put("cause", "PARTICIPANT_REQUEST");
        vars.put("requester", true);
        vars.put("buyer", true);
        vars.put("automatic", false);
        vars.put("reason", "SPAM");
        vars.put("deviceKnown", false);
        vars.put("localAddress", false);
        vars.put("failedAttempt", true);
        vars.put("occurredAt", "15 Kasım 2026, 14:22");
        vars.put("listingId", "42");
        return vars;
    }

    private static Map<String, Object> fullVariables() {
        Map<String, Object> vars = minimalVariables();
        List<Map<String, Object>> items = List.of(Map.of("title", "Bisiklet", "quantity", 2, "price", "900,00 TRY"));
        vars.put("sellerName", "Mehmet Demir");
        vars.put("listingPrice", "900,00 TRY");
        vars.put("listingCity", "Istanbul");
        vars.put("oldPrice", "1000");
        vars.put("newPrice", "900");
        vars.put("paymentMethod", "EWALLET");
        vars.put("reference", "A1B2C3D4");
        vars.put("payment", Map.of("transactionType", "ITEM_PURCHASE", "items", items, "couponCode", "YAZ10",
                "couponDiscount", "10,00 TRY", "campaignDiscount", "5,00 TRY", "listingTitle", "Bisiklet",
                "showcaseDays", 7, "total", "900,00 TRY", "date", "15.11.2026 14:22"));
        vars.put("unitPrice", "450,00 TRY");
        vars.put("quantity", 2);
        vars.put("expiresAt", "16.11.2026 14:00");
        vars.put("totalAmount", "900,00 TRY");
        vars.put("orderDate", "15.11.2026 14:22");
        vars.put("deliveryMethod", "SAFE_MEETUP");
        vars.put("meetupLocation", "Kadikoy");
        vars.put("meetupVerificationCode", "654321");
        vars.put("notes", "Not");
        vars.put("items", items);
        vars.put("date", "15.11.2026 14:22");
        vars.put("expiryDate", "15.12.2026 14:22");
        vars.put("paymentId", "A1B2C3D4");
        vars.put("benefits", List.of("Gunluk 8 Aura AI mesaji"));
        vars.put("effectiveFrom", "15.11.2026");
        vars.put("bands", List.of(Map.of("min", "0,00", "max", "4.999,99", "rate", "5"), Map.of("min", "5.000,00", "rate", "3")));
        vars.put("listingFee", "59,00");
        vars.put("shippingFee", "49,90");
        vars.put("freeShippingThreshold", "1.000,00");
        vars.put("adminNotes", "Aura note");
        vars.put("violation", "HARASSMENT");
        vars.put("appealDeadline", "20.11.2026 18:30");
        vars.put("sanctionNo", "SNC-2026-0001");
        vars.put("accountBlock", false);
        vars.put("blockedActions", List.of("SEND_MESSAGE", "CREATE_LISTING"));
        vars.put("userMessage", "Toplu mesaj gönderdiniz.");
        vars.put("startsAt", "27.11.2026 10:00");
        vars.put("endsAt", "30.11.2026 10:00");
        vars.put("liftMessage", "Kısıtlama kaldırıldı.");
        vars.put("appealViaSupport", true);
        vars.put("deviceKnown", true);
        vars.put("browser", "Firefox");
        vars.put("ipAddress", "1.2.3.4");
        return vars;
    }

    private static void assertLinksPointToKnownRoutes(String html) {
        Matcher matcher = HREF.matcher(html);
        while (matcher.find()) {
            String href = matcher.group(1);
            assertThat(KNOWN_ROUTES.stream().anyMatch(route -> href.equals(route) || href.startsWith(route + "/")))
                    .as("link target %s", href)
                    .isTrue();
        }
    }

    @ParameterizedTest
    @EnumSource(EmailTemplate.class)
    void rendersInsideSharedLayoutWithOnlyRequiredVariables(EmailTemplate template) {
        String html = render(template, minimalVariables());

        assertThat(html).contains("class=\"container\"").contains("class=\"footer\"").doesNotContain(MISSING_TEXT);
        assertThat(EMPTY_VALUE_CELL.matcher(html).find()).as("empty detail row").isFalse();
        assertThat(html).doesNotContain("href=\"\"");
        assertLinksPointToKnownRoutes(html);
    }

    @ParameterizedTest
    @EnumSource(EmailTemplate.class)
    void rendersWithEveryVariableSet(EmailTemplate template) {
        String html = render(template, fullVariables());

        assertThat(html).contains("class=\"container\"").doesNotContain(MISSING_TEXT);
        assertThat(EMPTY_VALUE_CELL.matcher(html).find()).as("empty detail row").isFalse();
        assertLinksPointToKnownRoutes(html);
    }

    @Test
    void receiptOmitsRowsThatHaveNoValue() {
        Map<String, Object> vars = minimalVariables();
        vars.remove("listingTitle");
        vars.put("transactionType", "EWALLET_DEPOSIT");

        String html = render(EmailTemplate.PAYMENT_RECEIPT, vars);

        assertThat(html).contains("Yüklenen Tutar").contains("1.000,00 TRY").contains("href=\"/payment-methods\"");
        assertThat(html).doesNotContain(">İlan<").doesNotContain("İşlem Referansı").doesNotContain("Ödeme Yöntemi");
    }

    /** The membership payment has its own email, every other type gets a receipt. */
    @ParameterizedTest
    @EnumSource(value = PaymentTransactionType.class, names = "MEMBERSHIP_PAYMENT", mode = EnumSource.Mode.EXCLUDE)
    void everyPaymentTypeHasReceiptWording(PaymentTransactionType type) {
        Map<String, Object> vars = minimalVariables();
        vars.put("transactionType", type.name());
        String html = render(EmailTemplate.PAYMENT_RECEIPT, vars);
        assertThat(html).doesNotContain(MISSING_TEXT);
        assertLinksPointToKnownRoutes(html);
    }

    @ParameterizedTest
    @EnumSource(OrderCancellationCause.class)
    void everyCancellationCauseIsWordedForBothSides(OrderCancellationCause cause) {
        Map<String, Object> vars = minimalVariables();
        vars.put("cause", cause.name());
        vars.put("shipDeadlineHours", 72);
        vars.put("meetupExpiryDays", 7);
        for (boolean requester : new boolean[]{true, false}) {
            vars.put("requester", requester);
            assertThat(render(EmailTemplate.ORDER_CANCELLED, vars)).contains("#ORD-1").contains("iptal edil");
        }
    }

    /** The delivery methods come from the enum: a renamed constant must not silently hide the address. */
    @Test
    void cargoOrderShowsTheEscapedShippingAddressToBothSides() {
        Map<String, Object> vars = fullVariables();
        vars.put("deliveryMethod", DeliveryMethod.CARGO.name());
        vars.put("shippingAddress", List.of("Moda Cad. <b>1</b>", "Istanbul"));
        for (EmailTemplate template : List.of(EmailTemplate.ORDER_CONFIRMATION, EmailTemplate.SALE_NOTIFICATION)) {
            assertThat(render(template, vars)).contains("Moda Cad. &lt;b&gt;1&lt;/b&gt;").doesNotContain("Buluşma Noktası");
        }
    }

    @Test
    void everyLabelledEnumValueHasAText() {
        EmailTexts texts = EmailTestSupport.texts();
        Map<String, Enum<?>[]> groups = Map.of(
                "transaction", PaymentTransactionType.values(),
                "violation", ViolationCategory.values(),
                "sanction-reason", SanctionReasonCategory.values(),
                "restricted-action", RestrictedAction.values());
        groups.forEach((group, values) -> {
            for (Enum<?> value : values) {
                assertThat(texts.label(group, value)).as("%s.%s", group, value).isNotBlank();
            }
        });
    }

    @ParameterizedTest
    @EnumSource(EmailTemplate.class)
    void everyEmailHasASubject(EmailTemplate template) {
        assertThat(EmailTestSupport.texts().subject(template, "Bisiklet")).isNotBlank().doesNotContain("{0}");
    }

    @Test
    void everyTemplateFileBelongsToAnEmail() throws IOException, URISyntaxException {
        Path root = Path.of(EmailTemplatesRenderTest.class.getResource("/templates/emails").toURI());
        try (Stream<Path> files = Files.walk(root)) {
            List<String> onDisk = files.filter(p -> p.toString().endsWith(".html") && !p.getParent().equals(root))
                    .map(p -> root.relativize(p).toString().replace('\\', '/')).toList();
            assertThat(onDisk).containsExactlyInAnyOrderElementsOf(
                    Arrays.stream(EmailTemplate.values()).map(EmailTemplate::path).distinct().toList());
        }
    }

    @Test
    void verificationCodeIsRenderedOnce() {
        String html = render(EmailTemplate.VERIFICATION_CODE, minimalVariables());
        assertThat(html.split("123456", -1)).hasSize(2);
    }
}
