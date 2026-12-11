package edu.kahe.turf;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class PasswordPolicyTest {
    private static final String EMAIL = "arjun.karthik@kahedu.edu.in";
    private static final String NAME = "Arjun Karthik";

    @Test
    void acceptsALongMixedPassword() {
        assertThat(PasswordPolicy.problem("Turf2026pass", EMAIL, NAME)).isNull();
        assertThat(PasswordPolicy.problem("Campus-Turf-2026", EMAIL, NAME)).isNull();
    }

    @Test
    void requiresTenCharacters() {
        assertThat(PasswordPolicy.problem("Turf2026p", EMAIL, NAME)).contains("at least 10");
        assertThat(PasswordPolicy.problem("Turf2026pa", EMAIL, NAME)).isNull();
    }

    @Test
    void requiresALetterAndANumber() {
        assertThat(PasswordPolicy.problem("turfpasswords", EMAIL, NAME)).contains("one number");
        assertThat(PasswordPolicy.problem("1234567890123", EMAIL, NAME)).contains("one letter");
    }

    @Test
    void rejectsCommonPasswords() {
        assertThat(PasswordPolicy.problem("password1234", EMAIL, NAME)).contains("common");
        assertThat(PasswordPolicy.problem("Qwerty1234", EMAIL, NAME)).contains("common");
    }

    @Test
    void rejectsTheEmailOrTheName() {
        assertThat(PasswordPolicy.problem("arjun.karthik-2026", EMAIL, NAME)).contains("email");
        assertThat(PasswordPolicy.problem("Karthik2026", "student1@kahedu.edu.in", NAME)).contains("name");
    }

    @Test
    void rejectsAnEmptyOrOverlongPassword() {
        assertThat(PasswordPolicy.problem("", EMAIL, NAME)).contains("Enter a password");
        assertThat(PasswordPolicy.problem("a1".repeat(40), EMAIL, NAME)).contains("too long");
    }
}
