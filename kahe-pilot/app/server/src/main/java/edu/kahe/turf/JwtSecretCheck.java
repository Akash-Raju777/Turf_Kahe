package edu.kahe.turf;

import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Set;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.env.ConfigurableEnvironment;

/**
 * Refuses to start the server when the JWT signing secret is missing, shorter
 * than 32 bytes, or one of the known default values. Runs before the Spring
 * context and before any database connection, so a bad secret stops the server
 * at once.
 */
public final class JwtSecretCheck implements EnvironmentPostProcessor {
    static final int MIN_BYTES = 32;

    /** Values that must never be used as the signing secret. */
    static final Set<String> KNOWN_DEFAULTS = Set.of(
        "secret", "password", "changeme", "change-me", "change_me",
        "change-me-in-production", "jwt-secret", "jwt_secret", "your-secret-key",
        "kahe-turf", "kahe-turf-secret", "kahe-turf-dev-secret", "turfdemo",
        "turf2026pass", "dev", "development", "test", "default");

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        String problem = problem(environment.getProperty("turf.jwt-secret", ""));
        if (problem != null) throw new IllegalStateException(problem);
    }

    /** Returns the failure message, or null when the secret is acceptable. */
    static String problem(String secret) {
        String value = secret == null ? "" : secret.strip();
        if (value.isEmpty()) {
            return "JWT_SECRET is missing. Set JWT_SECRET to a random value of at least 32 bytes before starting the server.";
        }
        String lower = value.toLowerCase(Locale.ROOT);
        if (KNOWN_DEFAULTS.contains(lower) || lower.contains("replace-with") || lower.contains("your-secret")) {
            return "JWT_SECRET is a known default or placeholder value. Generate a new random secret with openssl rand -base64 48.";
        }
        int bytes = value.getBytes(StandardCharsets.UTF_8).length;
        if (bytes < MIN_BYTES) {
            return "JWT_SECRET is too short (" + bytes + " bytes). It must be at least " + MIN_BYTES + " bytes.";
        }
        return null;
    }
}
