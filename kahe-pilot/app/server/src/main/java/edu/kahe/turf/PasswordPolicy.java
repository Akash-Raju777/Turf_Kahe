package edu.kahe.turf;

import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Set;

/**
 * The server's password rules. Every new password passes this check before it is
 * hashed. The rules are simple on purpose: a long, mixed password is easy for a
 * student to remember and hard to guess.
 */
final class PasswordPolicy {
    static final int MIN_LENGTH = 10;
    /** BCrypt reads at most 72 bytes and ignores anything after that. */
    static final int MAX_BYTES = 72;

    /** Passwords that are common on every campus and on every breach list. */
    private static final Set<String> COMMON = Set.of(
        "password1", "password12", "password123", "password1234", "passw0rd",
        "1234567890", "12345678910", "qwertyuiop", "qwerty1234", "1qaz2wsx3edc",
        "letmein123", "welcome123", "admin12345", "administrator", "iloveyou1",
        "changeme123", "kaheturf123", "turf123456", "kahe123456", "student123",
        "college123", "football12", "cricket123", "abc1234567", "abcdef1234");

    private PasswordPolicy() {}

    /** Returns a message for the student, or null when the password is allowed. */
    static String problem(String password, String email, String name) {
        if (password == null || password.isBlank()) return "Enter a password.";
        if (password.length() < MIN_LENGTH) return "Use at least " + MIN_LENGTH + " characters.";
        if (password.getBytes(StandardCharsets.UTF_8).length > MAX_BYTES) return "Password is too long.";
        if (password.chars().noneMatch(Character::isLetter)) return "Include at least one letter.";
        if (password.chars().noneMatch(Character::isDigit)) return "Include at least one number.";

        String lower = password.toLowerCase(Locale.ROOT);
        if (COMMON.contains(lower)) return "Choose a less common password.";

        String localPart = email == null ? "" : email.split("@", 2)[0].toLowerCase(Locale.ROOT);
        if (localPart.length() >= 3 && lower.contains(localPart)) {
            return "Do not use your email address in the password.";
        }
        if (name != null) {
            for (String word : name.toLowerCase(Locale.ROOT).split("[^a-z0-9]+")) {
                if (word.length() >= 3 && lower.contains(word)) {
                    return "Do not use your name in the password.";
                }
            }
        }
        return null;
    }
}
