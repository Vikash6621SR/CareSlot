package com.careslot.booking.security;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AuthRateLimiterTest {

    @Test
    void blocksAfterMaxFailedAttemptsAndClearsOnSuccess() {
        AuthRateLimiter limiter = new AuthRateLimiter();
        String key = "login:127.0.0.1:user@clinic.com";

        for (int i = 0; i < AuthRateLimiter.MAX_ATTEMPTS; i++) {
            assertThatCode(() -> limiter.checkAllowed(key)).doesNotThrowAnyException();
            limiter.recordFailure(key);
        }

        assertThatThrownBy(() -> limiter.checkAllowed(key))
                .isInstanceOf(AuthRateLimiter.RateLimitExceededException.class);

        limiter.clear(key);
        assertThatCode(() -> limiter.checkAllowed(key)).doesNotThrowAnyException();
    }
}
