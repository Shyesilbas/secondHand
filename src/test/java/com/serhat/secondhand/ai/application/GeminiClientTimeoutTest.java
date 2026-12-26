package com.serhat.secondhand.ai.application;

import com.serhat.secondhand.ai.dto.GeminiResponse;
import com.serhat.secondhand.ai.util.AiErrorCodes;
import com.serhat.secondhand.core.exception.BusinessException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestTemplate;

import java.net.ConnectException;
import java.net.SocketTimeoutException;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class GeminiClientTimeoutTest {

    private static final ResourceAccessException TIMEOUT =
            new ResourceAccessException("I/O error", new SocketTimeoutException("Read timed out"));

    @Mock
    private GlobalGeminiBudgetGuard budgetGuard;

    @Mock
    private RestTemplate restTemplate;

    private GeminiClient geminiClient;

    @BeforeEach
    void setUp() {
        geminiClient = new GeminiClient(budgetGuard);
        ReflectionTestUtils.setField(geminiClient, "restTemplate", restTemplate);
    }

    @Test
    void repeatsATimedOutAnswerOnceAndCountsBothCalls() {
        GeminiResponse answer = new GeminiResponse(List.of(
                new GeminiResponse.Candidate(new GeminiResponse.Content(List.of(new GeminiResponse.Part("Merhaba"))))));
        when(restTemplate.postForObject(anyString(), any(), eq(GeminiResponse.class)))
                .thenThrow(TIMEOUT)
                .thenReturn(answer);

        assertThat(geminiClient.generateText("soru")).isEqualTo("Merhaba");
        verify(budgetGuard, times(2)).checkAndConsumeDailyBudget();
    }

    @Test
    void reportsATimeoutAfterTheSecondAttempt() {
        when(restTemplate.postForObject(anyString(), any(), eq(GeminiResponse.class))).thenThrow(TIMEOUT);

        assertErrorCode(AiErrorCodes.AI_TIMEOUT);
        verifyCalls(2);
    }

    @Test
    void doesNotRepeatOtherConnectionErrors() {
        when(restTemplate.postForObject(anyString(), any(), eq(GeminiResponse.class)))
                .thenThrow(new ResourceAccessException("I/O error", new ConnectException("Connection refused")));

        assertErrorCode(AiErrorCodes.AI_UNEXPECTED_ERROR);
        verifyCalls(1);
    }

    private void assertErrorCode(AiErrorCodes expected) {
        assertThatThrownBy(() -> geminiClient.generateText("soru"))
                .isInstanceOfSatisfying(BusinessException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo(expected.getCode()));
    }

    private void verifyCalls(int count) {
        verify(restTemplate, times(count)).postForObject(anyString(), any(), eq(GeminiResponse.class));
    }
}
