package com.serhat.secondhand.user.application;

import com.serhat.secondhand.core.application.EnumSection;
import com.serhat.secondhand.core.util.EnumOptions;
import com.serhat.secondhand.user.domain.entity.enums.Gender;
import org.springframework.stereotype.Component;

import java.util.Map;

/** Genders shown in the profile form. */
@Component
class UserEnumSection implements EnumSection {

    @Override
    public Map<String, Object> entries() {
        return Map.of("genders", EnumOptions.of(Gender.values(), Gender::getLabel));
    }
}
