package edu.kahe.turf;

import java.time.Clock;
import java.util.HashMap;
import java.util.Map;
import org.springframework.stereotype.Component;

@Component
class RequestLimits {
    private final Clock clock;
    private final Map<String, Integer> counters = new HashMap<>();
    private long lastMinute = Long.MIN_VALUE;

    RequestLimits(Clock clock) {
        this.clock = clock;
    }

    synchronized void login(String address, String email) {
        hit("login-ip:" + address, 60);
        hit("login-account:" + email, 12);
    }

    synchronized void book(String address, String user) {
        hit("booking-ip:" + address, 180);
        hit("booking-user:" + user, 60);
    }

    /** Clears the per-minute counters. Tests call it so one class cannot use up another's budget. */
    synchronized void reset() {
        counters.clear();
        lastMinute = Long.MIN_VALUE;
    }

    private void hit(String key, int max) {
        long minute = clock.instant().getEpochSecond() / 60;
        if (minute != lastMinute) {
            counters.clear();
            lastMinute = minute;
        }
        int current = counters.getOrDefault(key, 0);
        if (current >= max) throw new ApiError(429, "RATE_LIMITED", "Too many requests. Try again shortly.");
        counters.put(key, current + 1);
    }
}
