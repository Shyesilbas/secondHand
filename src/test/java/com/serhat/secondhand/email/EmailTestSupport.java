package com.serhat.secondhand.email;

import com.serhat.secondhand.core.config.I18nConfig;
import com.serhat.secondhand.email.application.EmailTemplateService;
import com.serhat.secondhand.email.application.EmailTexts;
import org.springframework.context.MessageSource;
import org.thymeleaf.spring6.SpringTemplateEngine;
import org.thymeleaf.templatemode.TemplateMode;
import org.thymeleaf.templateresolver.ClassLoaderTemplateResolver;

/** Renders the real templates and texts without a Spring context. */
final class EmailTestSupport {

    private static final MessageSource MESSAGES = new I18nConfig().messageSource();

    private EmailTestSupport() {
    }

    static EmailTexts texts() {
        return new EmailTexts(MESSAGES);
    }

    static EmailTemplateService renderer() {
        ClassLoaderTemplateResolver resolver = new ClassLoaderTemplateResolver();
        resolver.setPrefix("templates/");
        resolver.setTemplateMode(TemplateMode.HTML);
        resolver.setCharacterEncoding("UTF-8");
        SpringTemplateEngine engine = new SpringTemplateEngine();
        engine.setTemplateResolver(resolver);
        engine.setTemplateEngineMessageSource(MESSAGES);
        return new EmailTemplateService(engine);
    }
}
