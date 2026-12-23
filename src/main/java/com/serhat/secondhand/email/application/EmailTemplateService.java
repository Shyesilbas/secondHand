package com.serhat.secondhand.email.application;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.thymeleaf.TemplateEngine;
import org.thymeleaf.context.Context;

import java.util.Map;

@Service
@RequiredArgsConstructor
public class EmailTemplateService {

    private final TemplateEngine templateEngine;

    /** Templates also get {@code mail}, the constant's name: the prefix of its keys in the text file. */
    public String render(EmailTemplate template, Map<String, Object> variables) {
        Context context = new Context(EmailTexts.LOCALE, variables);
        context.setVariable("mail", template.name());
        return templateEngine.process("emails/" + template.path(), context);
    }
}
