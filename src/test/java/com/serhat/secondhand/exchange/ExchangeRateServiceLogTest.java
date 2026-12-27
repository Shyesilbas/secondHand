package com.serhat.secondhand.exchange;

import com.serhat.secondhand.core.config.ExchangeConfig;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.exchange.application.ExchangeRateService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.test.web.client.ResponseCreator;
import org.springframework.web.client.RestTemplate;

import java.net.SocketTimeoutException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.client.ExpectedCount.once;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.anything;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withException;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;

/** The API key is part of the provider URL, and Spring repeats that URL in its exception messages. */
@ExtendWith(OutputCaptureExtension.class)
class ExchangeRateServiceLogTest {

    private static final String KEY = "secret-exchange-key";

    @Test
    void networkFailureDoesNotLogTheApiKey(CapturedOutput output) {
        assertFails(withException(new SocketTimeoutException("Read timed out")), "EXCHANGE_SERVICE_UNAVAILABLE");
        assertThat(output).contains("SocketTimeoutException").doesNotContain(KEY);
    }

    @Test
    void httpFailureDoesNotLogTheApiKey(CapturedOutput output) {
        assertFails(withStatus(HttpStatus.FORBIDDEN), "EXCHANGE_SERVICE_ERROR");
        assertThat(output).contains("HTTP 403").doesNotContain(KEY);
    }

    private void assertFails(ResponseCreator response, String expectedCode) {
        ExchangeConfig config = mock(ExchangeConfig.class);
        when(config.getKey()).thenReturn(KEY);
        ExchangeRateService service = new ExchangeRateService(config);
        RestTemplate restTemplate = (RestTemplate) ReflectionTestUtils.getField(service, "restTemplate");
        MockRestServiceServer.bindTo(restTemplate).build().expect(once(), anything()).andRespond(response);

        assertThatThrownBy(() -> service.getRate("USD", "TRY"))
                .isInstanceOfSatisfying(BusinessException.class, e -> assertThat(e.getErrorCode()).isEqualTo(expectedCode));
    }
}
