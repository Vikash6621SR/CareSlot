package com.careslot.booking.security;

import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Lightweight sliding-window rate limiter & temporary lockout for authentication endpoints.
 * Limits repeated failed attempts per (client IP + identifier) to mitigate brute-force attacks.
 */
@Component
public class AuthRateLimiter {

    public static final int MAX_ATTEMPTS = 5;
    public static final long WINDOW_SECONDS = 300; // 5 minutes

    private final Map<String, Deque<Instant>> attempts = new ConcurrentHashMap<>();

    public void checkAllowed(String bucketKey) {
        Deque<Instant> window = attempts.get(bucketKey);
        if (window == null) return;
        pruneOld(window, Instant.now());
        if (window.size() >= MAX_ATTEMPTS) {
            throw new RateLimitExceededException("Too many attempts. Please wait a few minutes and try again.");
        }
    }

    public void recordFailure(String bucketKey) {
        Deque<Instant> window = attempts.computeIfAbsent(bucketKey, k -> new ArrayDeque<>());
        synchronized (window) {
            pruneOld(window, Instant.now());
            window.addLast(Instant.now());
        }
    }

    public void clear(String bucketKey) {
        attempts.remove(bucketKey);
    }

    private void pruneOld(Deque<Instant> window, Instant now) {
        Instant cutoff = now.minusSeconds(WINDOW_SECONDS);
        while (!window.isEmpty() && window.peekFirst().isBefore(cutoff)) {
            window.pollFirst();
        }
    }

    public static class RateLimitExceededException extends RuntimeException {
        public RateLimitExceededException(String message) {
            super(message);
        }
    }
}
