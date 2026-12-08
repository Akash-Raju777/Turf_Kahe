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
import java.security.SecureRandom;
import java.text.ParseException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.Locale;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

@Service
class Accounts {
    private final Store store;
    private final Clock clock;
    private final BCryptPasswordEncoder passwords = new BCryptPasswordEncoder();
    private final byte[] secret;
    private final String domain;
    private final boolean demo;

    Accounts(Store store, Clock clock, @Value("${turf.domain}") String domain,
        @Value("${turf.demo}") boolean demo, @Value("${turf.jwt-secret}") String secret) {
        this.store = store;
        this.clock = clock;
        this.domain = domain.toLowerCase(Locale.ROOT);
        this.demo = demo;
        byte[] configuredSecret = secret.getBytes(StandardCharsets.UTF_8);
        if (configuredSecret.length < 32) {
            if (!demo) throw new IllegalStateException("Set TURF_JWT_SECRET to at least 32 bytes.");
            configuredSecret = new SecureRandom().generateSeed(32);
        }
        this.secret = configuredSecret;
    }

    void seed() {
        if (!demo || store.find("user", "user-1") != null) return;
        String hash = passwords.encode("Turf2026pass");
        seedUser("user-1", "student1", "Arjun Karthik", "student", "KA21CS001", "CSE", hash);
        seedUser("user-2", "student2", "Priya M.", "student", "KA21CS002", "CSE", hash);
        seedUser("user-3", "admin", "Sports Office Admin", "admin", "STAFF001", "Sports", hash);
    }

    private void seedUser(String id, String login, String name, String role, String roll, String department, String hash) {
        store.put("user", id, object("id", id, "email", login + "@" + domain, "name", name, "role", role,
            "studentId", roll, "rollNumber", roll, "department", department, "emailVerified", true,
            "profileComplete", true, "rollNumberVerified", true, "blocked", false, "accountStatus", "active",
            "createdAt", clock.instant().toString(), "passwordHash", hash, "demoAccount", true));
    }

    ObjectNode login(ObjectNode input, boolean testAdmin) {
        if (testAdmin && !demo) throw unavailable("TEST_ADMIN_DISABLED", "Staff test sign-in is disabled.");
        String email = email(input);
        String password = password(input);
        ObjectNode user = store.list("user").stream().filter(record -> is(record, "email", email)).findFirst().orElse(null);
        if (!enabled(user) || (testAdmin && !is(user, "role", "admin"))
            || !passwords.matches(password, user.path("passwordHash").asText())) {
            throw new ApiError(401, "INVALID_CREDENTIALS", "The email or password is incorrect.");
        }
        return loginResult(user);
    }

    ObjectNode register(ObjectNode input) {
        if (!demo) throw unavailable("REGISTRATION_UNAVAILABLE", "College email verification is not configured.");
        String name = required(input, "fullName").strip();
        String email = email(input);
        String password = password(input);
        String roll = required(input, "rollNumber").replaceAll("\\s+", "").toUpperCase(Locale.ROOT);
        if (name.length() < 3 || password.length() < 8) throw ApiError.invalid("Enter a full name and a password of at least eight characters.");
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
        return loginResult(user).put("emailVerificationRequired", true);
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
        ObjectNode user = session == null ? null : store.find("user", session.path("userId").asText());
        return enabled(user) ? user : null;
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

    void logout(String token) {
        ObjectNode session = sessionRecord(token);
        if (session != null) store.remove("session", session.path("id").asText());
    }

    static ObjectNode view(ObjectNode user) {
        ObjectNode copy = user.deepCopy();
        copy.remove(java.util.List.of("passwordHash", "demoAccount"));
        return copy;
    }

    private boolean enabled(ObjectNode user) {
        return user != null && (demo || !user.path("demoAccount").asBoolean());
    }

    static ObjectNode require(ObjectNode user, String role) {
        if (user == null) throw new ApiError(401, "AUTH_REQUIRED", "Please sign in.");
        if (role != null && !is(user, "role", role)) throw new ApiError(403, "FORBIDDEN", "You do not have access to this action.");
        if ("student".equals(role) && !user.path("emailVerified").asBoolean()) {
            throw new ApiError(403, "EMAIL_UNVERIFIED", "Verify your college email to continue.");
        }
        return user;
    }

    static ApiError unavailable(String code, String message) {
        return new ApiError(503, code, message);
    }

    private ObjectNode loginResult(ObjectNode user) {
        Instant now = clock.instant();
        String sessionId = id();
        String userId = user.path("id").asText();
        SignedJWT jwt = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.HS256).type(JOSEObjectType.JWT).build(),
            new JWTClaimsSet.Builder().issuer("kahe-turf").subject(userId).jwtID(sessionId)
                .issueTime(Date.from(now)).expirationTime(Date.from(now.plus(Duration.ofHours(12)))).build());
        try {
            jwt.sign(new MACSigner(secret));
        } catch (JOSEException error) {
            throw new IllegalStateException("Could not sign session", error);
        }
        store.put("session", sessionId, object("id", sessionId, "userId", userId, "createdAt", now.toString()));
        return object("user", view(user), "token", jwt.serialize());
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
            return session != null && is(session, "userId", claims.getSubject()) ? session : null;
        } catch (ParseException | JOSEException error) {
            return null;
        }
    }

    private String email(ObjectNode body) {
        String email = required(body, "email").strip().toLowerCase(Locale.ROOT);
        if (!email.matches("[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@" + java.util.regex.Pattern.quote(domain))) {
            throw ApiError.invalid("Please sign in with your college email.");
        }
        return email;
    }

    private String password(ObjectNode body) {
        String password = required(body, "password");
        if (password.getBytes(StandardCharsets.UTF_8).length > 72) throw ApiError.invalid("Password is too long.");
        return password;
    }
}
