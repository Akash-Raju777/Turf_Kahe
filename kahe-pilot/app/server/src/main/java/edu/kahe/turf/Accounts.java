package edu.kahe.turf;

import static edu.kahe.turf.Fields.*;

import com.fasterxml.jackson.databind.node.ObjectNode;
import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JOSEObjectType;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jose.crypto.MACVerifier;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import java.nio.charset.StandardCharsets;
import java.text.ParseException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

@Service
class Accounts {
    private static final Logger log = LoggerFactory.getLogger(Accounts.class);
    private final Store store;
    private final Clock clock;
    private final BCryptPasswordEncoder passwords;
    private final int passwordStrength;
    private final int sessionDays;
    private final int maxSessions;
    private final String demoPassword;
    private final byte[] secret;
    private final String domain;
    private final boolean demo;
    /** Turns the "verify your college email first" gate on or off without a code change. */
    private final boolean requireVerifiedStudent;

    Accounts(Store store, Clock clock, BCryptPasswordEncoder passwords,
        @Value("${turf.domain}") String domain, @Value("${turf.demo}") boolean demo,
        @Value("${turf.demo-password:}") String demoPassword,
        @Value("${turf.password-strength:12}") int passwordStrength,
        @Value("${turf.session-days:30}") int sessionDays,
        @Value("${turf.max-sessions:5}") int maxSessions,
        @Value("${turf.require-verified-student:true}") boolean requireVerifiedStudent,
        @Value("${turf.jwt-secret}") String secret) {
        if (sessionDays < 1 || sessionDays > 365) {
            throw new IllegalStateException("SESSION_TTL_DAYS must be between 1 and 365.");
        }
        if (maxSessions < 1 || maxSessions > 50) {
            throw new IllegalStateException("MAX_SESSIONS must be between 1 and 50.");
        }
        this.sessionDays = sessionDays;
        this.maxSessions = maxSessions;
        this.store = store;
        this.clock = clock;
        this.passwords = passwords;
        this.passwordStrength = passwordStrength;
        this.domain = domain.toLowerCase(Locale.ROOT);
        this.demo = demo;
        this.demoPassword = demoPassword;
        this.requireVerifiedStudent = requireVerifiedStudent;
        byte[] configuredSecret = secret.getBytes(StandardCharsets.UTF_8);
        if (configuredSecret.length < 32) {
            // JwtSecretCheck stops the server earlier; keep the guard for direct use.
            throw new IllegalStateException("JWT_SECRET must be at least 32 bytes. See app/server/.env.example.");
        }
        this.secret = configuredSecret;
    }

    /**
     * Demo accounts exist only in demo mode, and only when the operator sets
     * DEMO_PASSWORD. No password is written in the code.
     */
    void seed() {
        if (!demo || store.find("user", "user-1") != null) return;
        if (demoPassword.isBlank()) {
            log.warn("DEMO_MODE is on but DEMO_PASSWORD is empty, so the demo accounts were not created.");
            return;
        }
        String problem = PasswordPolicy.problem(demoPassword, "student1@" + domain, "Arjun Karthik");
        if (problem != null) throw new IllegalStateException("DEMO_PASSWORD is not allowed: " + problem);
        String hash = passwords.encode(demoPassword);
        seedUser("user-1", "student1", "Arjun Karthik", "student", "KA21CS001", "CSE", hash);
        seedUser("user-2", "student2", "Priya M.", "student", "KA21CS002", "CSE", hash);
        seedUser("user-3", "admin", "KAHE Admin", "admin", "STAFF001", "Administration", hash);
    }

    private void seedUser(String id, String login, String name, String role, String roll, String department, String hash) {
        store.put("user", id, object("id", id, "email", login + "@" + domain, "name", name, "role", role,
            "studentId", roll, "rollNumber", roll, "department", department, "emailVerified", true,
            "profileComplete", true, "rollNumberVerified", true, "blocked", false, "accountStatus", "active",
            "createdAt", clock.instant().toString(), "passwordHash", hash, "demoAccount", true));
    }

    ObjectNode login(ObjectNode input, boolean testAdmin, String deviceLabel) {
        if (testAdmin && !demo) throw unavailable("TEST_ADMIN_DISABLED", "Staff test sign-in is disabled.");
        String email = email(input);
        String password = password(input);
        ObjectNode user = store.list("user").stream().filter(record -> is(record, "email", email)).findFirst().orElse(null);
        if (!enabled(user) || (testAdmin && !is(user, "role", "admin"))
            || !passwords.matches(password, user.path("passwordHash").asText())) {
            // Same code and message for an unknown email and a wrong password.
            throw new ApiError(401, "INVALID_CREDENTIALS", "The email or password is incorrect.");
        }
        if (user.path("blocked").asBoolean()) {
            // The password was correct, but the account is paused by the sports office.
            throw new ApiError(403, "STUDENT_BLOCKED", "Your account is paused. Contact the sports office.");
        }
        if (needsStrongerHash(user.path("passwordHash").asText())) {
            // The password is correct, so it is safe to replace an old, weaker hash.
            store.put("user", user.path("id").asText(), user.put("passwordHash", passwords.encode(password)));
        }
        return loginResult(user, deviceLabel);
    }

    /**
     * Replaces a stored hash that is not BCrypt (an old plain-text value) with a
     * BCrypt hash of the same password, so existing accounts keep working. Runs
     * at startup inside the write lock. Returns how many rows changed.
     */
    int convertLegacyHashes() {
        int converted = 0;
        for (ObjectNode user : store.list("user")) {
            String stored = user.path("passwordHash").asText("");
            if (stored.isBlank() || isBcrypt(stored)) continue;
            store.put("user", user.path("id").asText(), user.put("passwordHash", passwords.encode(stored)));
            converted++;
        }
        return converted;
    }

    private static boolean isBcrypt(String hash) {
        return hash.startsWith("$2a$") || hash.startsWith("$2b$") || hash.startsWith("$2y$");
    }

    /** True for a BCrypt hash made with a lower cost than the configured strength. */
    private boolean needsStrongerHash(String hash) {
        if (!isBcrypt(hash) || hash.length() < 7) return false;
        try {
            return Integer.parseInt(hash.substring(4, 6)) < passwordStrength;
        } catch (NumberFormatException error) {
            return false;
        }
    }

    ObjectNode register(ObjectNode input) {
        if (!demo) throw unavailable("REGISTRATION_UNAVAILABLE", "College email verification is not configured.");
        String name = required(input, "fullName").strip();
        String email = email(input);
        String password = password(input);
        String roll = required(input, "rollNumber").replaceAll("\\s+", "").toUpperCase(Locale.ROOT);
        if (name.length() < 3) throw ApiError.invalidField("fullName", "Enter your full name.");
        String passwordProblem = PasswordPolicy.problem(password, email, name);
        if (passwordProblem != null) throw ApiError.invalidField("password", passwordProblem);
        String department = required(input, "departmentId");
        String programme = required(input, "programmeId");
        int duration = integer(input, "programmeDurationYears", 1, 10);
        int admission = integer(input, "admissionYear", 2000, 2100);
        if (store.list("user").stream().anyMatch(user -> is(user, "email", email) || is(user, "rollNumber", roll))) {
            throw ApiError.conflict("ACCOUNT_EXISTS", "That email or roll number is already registered.");
        }
        String id = id();
        ObjectNode user = object("id", id, "uid", id, "name", name, "email", email, "role", "student",
            "studentId", roll, "rollNumber", roll, "departmentId", department, "programmeId", programme,
            "programmeDurationYears", duration, "admissionYear", admission, "graduationYear", admission + duration,
            "emailVerified", false, "profileComplete", true, "rollNumberVerified", false, "blocked", false,
            "accountStatus", "pending_verification", "createdAt", clock.instant().toString(),
            "passwordHash", passwords.encode(password), "demoAccount", true);
        for (String field : new String[]{"currentYear", "currentSemester"}) {
            if (input.has(field)) user.put(field, integer(input, field, 1, 20));
        }
        if (input.has("academicSource")) {
            String source = required(input, "academicSource");
            if (!source.equals("calendar") && !source.equals("self_reported")) throw ApiError.invalid("Invalid academic source.");
            user.put("academicSource", source);
        }
        store.put("user", id, user);
        return loginResult(user, null).put("emailVerificationRequired", true);
    }

    ObjectNode verify(ObjectNode user) {
        if (user == null) return object("verified", false, "simulated", false);
        if (!demo || user.path("emailVerified").asBoolean()) {
            return object("verified", user.path("emailVerified").asBoolean(), "simulated",
                user.path("emailVerificationSimulated").asBoolean());
        }
        user.put("emailVerified", true).put("emailVerificationSimulated", true).put("accountStatus", "active");
        store.put("user", user.path("id").asText(), user);
        return object("verified", true, "simulated", true);
    }

    ObjectNode user(String token) {
        ObjectNode session = sessionRecord(token);
        if (session == null) return null;
        ObjectNode user = store.find("user", session.path("userId").asText());
        // Role and status come from the database on every request, so a demoted or
        // blocked account loses access at once, even with a valid token.
        if (!enabled(user) || user.path("blocked").asBoolean()) return null;
        touch(session);
        return user;
    }

    ObjectNode session(String token) {
        ObjectNode stored = sessionRecord(token);
        if (stored == null) return null;
        ObjectNode user = store.find("user", stored.path("userId").asText());
        if (!enabled(user)) return null;
        return object("id", user.path("id"), "mode", "authenticated", "isAuthenticated", true,
            "isGuest", false, "user", view(user), "token", token, "createdAt", stored.path("createdAt"));
    }

    ObjectNode guest() {
        return object("id", "guest-" + id(), "mode", "guest", "isAuthenticated", false,
            "isGuest", true, "createdAt", clock.instant().toString());
    }

    /** Revokes this one session. The record stays, so the revocation can be seen. */
    void logout(String token) {
        ObjectNode session = sessionRecord(token);
        if (session != null) revoke(session);
    }

    /** Revokes every open session of one user: logout-all, a block, or a password change. */
    int revokeAll(String userId) {
        int revoked = 0;
        for (ObjectNode session : store.sessionsFor(userId)) {
            if (!session.path("revoked").asBoolean()) {
                revoke(session);
                revoked++;
            }
        }
        return revoked;
    }

    /**
     * Ends every session after a password write. One place for a password change
     * today and for the future password-reset flow, so a new password can never
     * leave an old device signed in.
     */
    int endSessionsAfterPasswordWrite(String userId) {
        return revokeAll(userId);
    }

    /**
     * Changes the signed-in user's password and revokes every session, including
     * this one, so the new password must be used on every device.
     */
    void changePassword(ObjectNode user, ObjectNode input) {
        String current = required(input, "currentPassword");
        String next = required(input, "newPassword");
        if (current.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw ApiError.invalidField("currentPassword", "Password is too long.");
        }
        // A wrong current password is a normal 400, never a 401: the token is fine.
        if (!passwords.matches(current, user.path("passwordHash").asText())) {
            throw ApiError.invalidField("currentPassword", "The current password is incorrect.");
        }
        String problem = PasswordPolicy.problem(next, user.path("email").asText(), user.path("name").asText());
        if (problem != null) throw ApiError.invalidField("newPassword", problem);
        if (passwords.matches(next, user.path("passwordHash").asText())) {
            throw ApiError.invalidField("newPassword", "Choose a password you have not used before.");
        }
        user.put("passwordHash", passwords.encode(next)).put("passwordChangedAt", clock.instant().toString());
        store.put("user", user.path("id").asText(), user);
        endSessionsAfterPasswordWrite(user.path("id").asText());
    }

    private void revoke(ObjectNode session) {
        session.put("revoked", true).put("revokedAt", clock.instant().toString());
        store.put("session", session.path("id").asText(), session);
    }

    /** Keeps "last seen" close to the truth without a write on every single request. */
    private void touch(ObjectNode session) {
        try {
            Instant last = Instant.parse(session.path("lastSeenAt").asText(""));
            if (Duration.between(last, clock.instant()).toSeconds() < 300) return;
        } catch (RuntimeException ignored) {
            // A session without a readable lastSeenAt is simply refreshed below.
        }
        session.put("lastSeenAt", clock.instant().toString());
        store.put("session", session.path("id").asText(), session);
    }

    static ObjectNode view(ObjectNode user) {
        ObjectNode copy = user.deepCopy();
        copy.remove(java.util.List.of("passwordHash", "demoAccount"));
        return copy;
    }

    private boolean enabled(ObjectNode user) {
        return user != null && (demo || !user.path("demoAccount").asBoolean());
    }

    ObjectNode require(ObjectNode user, String role) {
        if (user == null) throw new ApiError(401, "AUTH_REQUIRED", "Please sign in.");
        if (role != null && !is(user, "role", role)) throw new ApiError(403, "FORBIDDEN", "You do not have access to this action.");
        if ("student".equals(role) && requireVerifiedStudent && !user.path("emailVerified").asBoolean()) {
            throw new ApiError(403, "EMAIL_UNVERIFIED", "Verify your college email to continue.");
        }
        return user;
    }

    static ApiError unavailable(String code, String message) {
        return new ApiError(503, code, message);
    }

    private ObjectNode loginResult(ObjectNode user, String deviceLabel) {
        Instant now = clock.instant();
        Instant expires = now.plus(Duration.ofDays(sessionDays));
        String sessionId = id();
        String userId = user.path("id").asText();
        String role = user.path("role").asText("student");
        // Only identity, role and the session ID. No password, no email, no name.
        SignedJWT jwt = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.HS256).type(JOSEObjectType.JWT).build(),
            new JWTClaimsSet.Builder().issuer("kahe-turf").subject(userId).jwtID(sessionId)
                .claim("role", role)
                .issueTime(Date.from(now)).expirationTime(Date.from(expires)).build());
        try {
            jwt.sign(new MACSigner(secret));
        } catch (JOSEException error) {
            throw new IllegalStateException("Could not sign session", error);
        }
        store.put("session", sessionId, object("id", sessionId, "userId", userId,
            "sequence", store.nextSessionNumber(),
            "createdAt", now.toString(), "lastSeenAt", now.toString(),
            "deviceLabel", label(deviceLabel), "revoked", false, "expiresAt", expires.toString()));
        trimSessions(userId);
        return object("user", view(user), "token", jwt.serialize());
    }

    /**
     * Keeps at most MAX_SESSIONS open sessions per user. The oldest logins are
     * revoked first, so a new sign-in always succeeds on a shared campus device.
     * Runs inside the login write transaction, which is serialized by the write
     * lock, so two logins cannot both pass the limit.
     */
    private void trimSessions(String userId) {
        List<ObjectNode> open = store.sessionsFor(userId).stream()
            .filter(session -> !session.path("revoked").asBoolean())
            .filter(this::notExpired)
            .toList();
        for (int index = 0; index < open.size() - maxSessions; index++) revoke(open.get(index));
    }

    private boolean notExpired(ObjectNode session) {
        String expiresAt = session.path("expiresAt").asText("");
        try {
            return expiresAt.isEmpty() || clock.instant().isBefore(Instant.parse(expiresAt));
        } catch (RuntimeException error) {
            return false;
        }
    }

    /** A short, printable device label for the session list. Never personal data. */
    private static String label(String device) {
        if (device == null) return "Unknown device";
        String clean = device.replaceAll("[^\\p{Alnum} ._()/:-]", "").strip();
        if (clean.isEmpty()) return "Unknown device";
        return clean.length() > 60 ? clean.substring(0, 60) : clean;
    }

    private ObjectNode sessionRecord(String token) {
        if (token == null || token.length() > 4096) return null;
        try {
            SignedJWT jwt = SignedJWT.parse(token);
            if (!JWSAlgorithm.HS256.equals(jwt.getHeader().getAlgorithm()) || !jwt.verify(new MACVerifier(secret))) return null;
            JWTClaimsSet claims = jwt.getJWTClaimsSet();
            if (!"kahe-turf".equals(claims.getIssuer()) || claims.getExpirationTime() == null
                || !clock.instant().isBefore(claims.getExpirationTime().toInstant())) return null;
            ObjectNode session = store.find("session", claims.getJWTID());
            if (session == null || !is(session, "userId", claims.getSubject())) return null;
            // A revoked session fails at once, even with a valid signature and expiry.
            if (session.path("revoked").asBoolean()) return null;
            String expiresAt = session.path("expiresAt").asText("");
            if (!expiresAt.isEmpty() && !clock.instant().isBefore(Instant.parse(expiresAt))) return null;
            return session;
        } catch (ParseException | JOSEException error) {
            return null;
        }
    }

    private String email(ObjectNode body) {
        String email = required(body, "email").strip().toLowerCase(Locale.ROOT);
        if (!email.matches("[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@" + java.util.regex.Pattern.quote(domain))) {
            throw ApiError.invalidField("email", "Please sign in with your college email.");
        }
        return email;
    }

    private String password(ObjectNode body) {
        String password = required(body, "password");
        if (password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw ApiError.invalidField("password", "Password is too long.");
        }
        return password;
    }
}
