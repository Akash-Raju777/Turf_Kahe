package edu.kahe.turf;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class JwtSecretCheckTest {
    private static final String GOOD = "0V4i7Yb3tRk8pQm2sN6wZc1dFh5jL9xE";

    @Test
    void refusesMissingEmptyAndBlankSecrets() {
        assertThat(JwtSecretCheck.problem(null)).contains("missing");
        assertThat(JwtSecretCheck.problem("")).contains("missing");
        assertThat(JwtSecretCheck.problem("   ")).contains("missing");
    }

    @Test
    void refusesShortSecrets() {
        assertThat(JwtSecretCheck.problem("short-secret")).contains("too short");
        assertThat(JwtSecretCheck.problem("x".repeat(31))).contains("31 bytes");
        assertThat(JwtSecretCheck.problem("x".repeat(32))).isNull();
    }

    @Test
    void refusesKnownDefaultValues() {
        assertThat(JwtSecretCheck.problem("changeme")).contains("default");
        assertThat(JwtSecretCheck.problem("CHANGE-ME-IN-PRODUCTION")).contains("default");
        assertThat(JwtSecretCheck.problem(" Turf2026pass ")).contains("default");
    }

    @Test
    void acceptsARandomSecret() {
        assertThat(JwtSecretCheck.problem(GOOD)).isNull();
    }
}
