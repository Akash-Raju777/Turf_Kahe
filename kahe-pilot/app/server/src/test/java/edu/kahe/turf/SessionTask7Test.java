package edu.kahe.turf;

import static edu.kahe.turf.Fields.object;
import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/**
 * Checks the persistent session: a 30-day token with only identity, role and a
 * session ID; a database row per login; revocation at once on logout, logout-all
 * and block; and role and status loaded from the database on every request.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {"turf.demo=true", "turf.demo-password=Turf2026pass",
        "turf.jwt-secret=session-test-secret-32-bytes-0123456789abc", "server.address=127.0.0.1"})
class SessionTask7Test {
    private static final Instant NOW = Instant.parse("2026-12-08T09:46:00Z");
    private static final MutableClock CLOCK = new MutableClock(NOW);

    /** A clock the test can move forward to prove that an expired token is refused. */
    static final class MutableClock extends Clock {
        private volatile Instant instant;

        MutableClock(Instant instant) {
            this.instant = instant;
        }

        void set(Instant value) {
            this.instant = value;
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return instant;
        }
    }

    @BeforeEach
    @AfterEach
    void resetClock() {
        CLOCK.set(NOW);
        // The limiter counts per calendar minute. The fixed test clock keeps the
        // same minute for the whole class, so one test would exhaust the shared
        // login budget for the next. Reset it with the clock.
        limits.reset();
    }

    @TestConfiguration
    static class ServerTime {
        @Bean
        @Primary
        Clock testClock() {
            return CLOCK;
        }
    }

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) throws IOException {
        Path root = Path.of("target", "embedded-postgres-session").toAbsolutePath();
        java.nio.file.Files.createDirectories(root);
        EmbeddedPostgres postgres = EmbeddedPostgres.builder().setOverrideWorkingDirectory(root.toFile()).start();
        registry.add("spring.datasource.url", () -> postgres.getJdbcUrl("postgres", "postgres"));
        registry.add("spring.datasource.username", () -> "postgres");
        registry.add("spring.datasource.password", () -> "");
    }

    @Autowired TestRestTemplate client;
    @Autowired JdbcTemplate sql;
    @Autowired Store store;
    @Autowired SessionMaintenance maintenance;
    @Autowired RequestLimits limits;

    @Test
    void tokenHoldsOnlyIdentityRoleAndSessionForThirtyDays() {
        String token = login("student1", "Android app");
        JsonNode claims = claims(token);
        assertThat(claims.path("sub").asText()).isNotBlank();
        assertThat(claims.path("jti").asText()).isNotBlank();
        assertThat(claims.path("role").asText()).isEqualTo("student");
        assertThat(claims.path("iss").asText()).isEqualTo("kahe-turf");
        assertThat(claims.path("exp").asLong() - claims.path("iat").asLong()).isEqualTo(Duration.ofDays(30).toSeconds());
        // No password, email, name or other personal data in the token.
        String payload = new String(Base64.getUrlDecoder().decode(token.split("\\.")[1]), StandardCharsets.UTF_8);
        assertThat(payload).doesNotContain("kahedu.edu.in").doesNotContain("Arjun").doesNotContain("password");
    }

    @Test
    void everyLoginCreatesItsOwnSessionRow() {
        String first = login("student1", "Android app");
        String second = login("student1", "iPhone or iPad app");
        assertThat(claims(first).path("jti").asText()).isNotEqualTo(claims(second).path("jti").asText());

        Map<String, Object> row = sql.queryForMap(
            "select body::jsonb ->> 'deviceLabel' as device, body::jsonb ->> 'revoked' as revoked,"
                + " body::jsonb ->> 'expiresAt' as expires from turf_record"
                + " where kind = 'session' and body::jsonb ->> 'id' = ?",
            claims(second).path("jti").asText());
        assertThat(row.get("device")).isEqualTo("iPhone or iPad app");
        assertThat(row.get("revoked")).isEqualTo("false");
        assertThat(Instant.parse(row.get("expires").toString())).isEqualTo(NOW.plus(Duration.ofDays(30)));
        assertThat(sql.queryForObject("select count(*) from turf_record where kind = 'session' and body::jsonb ->> 'userId' = 'user-1'",
            Integer.class)).isGreaterThanOrEqualTo(2);
    }

    @Test
    void logoutRevokesOnlyThatSession() {
        String first = login("student2", "Android app");
        String second = login("student2", "Android app");
        String otherUser = login("student1", "Android app");
        assertThat(post("/api/auth/logout", first, null).getStatusCode().value()).isEqualTo(204);
        assertThat(get("/api/auth/profile", first).getStatusCode().value()).isEqualTo(401);
        assertThat(get("/api/auth/profile", second).getStatusCode().value()).isEqualTo(200);
        // Another student's session is untouched.
        assertThat(get("/api/auth/profile", otherUser).getStatusCode().value()).isEqualTo(200);
    }

    @Test
    void expiredTokenAndMissingTokenAreRejected() {
        String token = login("student1", "Android app");
        assertThat(get("/api/auth/profile", null).getStatusCode().value()).isEqualTo(401);
        CLOCK.set(NOW.plus(Duration.ofDays(31)));
        var expired = get("/api/auth/profile", token);
        assertThat(expired.getStatusCode().value()).isEqualTo(401);
        assertThat(expired.getBody().path("code").asText()).isEqualTo("INVALID_SESSION");
    }

    @Test
    void onlyFiveSessionsStayOpenPerUser() {
        String[] tokens = new String[6];
        for (int index = 0; index < tokens.length; index++) tokens[index] = login("student1", "Android app " + index);

        // The newest five stay open; the oldest of the six is revoked.
        assertThat(get("/api/auth/profile", tokens[0]).getStatusCode().value()).isEqualTo(401);
        for (int index = 1; index < tokens.length; index++) {
            assertThat(get("/api/auth/profile", tokens[index]).getStatusCode().value()).isEqualTo(200);
        }
        Integer open = sql.queryForObject("select count(*) from turf_record where kind = 'session'"
                + " and body::jsonb ->> 'userId' = 'user-1'"
                + " and not (body::jsonb ->> 'revoked')::boolean"
                + " and (body::jsonb ->> 'expiresAt')::timestamptz > ?",
            Integer.class, java.sql.Timestamp.from(NOW));
        assertThat(open).isLessThanOrEqualTo(5);
    }

    @Test
    void expiredSessionRowsAreCleanedUpOnSchedule() {
        store.put("session", "session-expired", object("id", "session-expired", "userId", "cleanup-user",
            "createdAt", NOW.minus(Duration.ofDays(40)).toString(), "lastSeenAt", NOW.minus(Duration.ofDays(40)).toString(),
            "deviceLabel", "Android app", "revoked", false, "expiresAt", NOW.minus(Duration.ofDays(1)).toString()));
        store.put("session", "session-live", object("id", "session-live", "userId", "cleanup-user",
            "createdAt", NOW.toString(), "lastSeenAt", NOW.toString(),
            "deviceLabel", "Android app", "revoked", false, "expiresAt", NOW.plus(Duration.ofDays(1)).toString()));
        try {
            assertThat(maintenance.cleanup()).isGreaterThanOrEqualTo(1);
            assertThat(store.find("session", "session-expired")).isNull();
            assertThat(store.find("session", "session-live")).isNotNull();
        } finally {
            store.remove("session", "session-live");
        }
    }

    @Test
    void changingThePasswordRevokesEverySession() {
        var registered = post("/api/auth/register", null, object("fullName", "Session Tester",
            "email", "session7@kahedu.edu.in", "password", "Testing-2026", "rollNumber", "SESSION7",
            "departmentId", "cse", "programmeId", "be-cse", "programmeDurationYears", 4, "admissionYear", 2025));
        assertThat(registered.getStatusCode().value()).isEqualTo(201);
        String first = registered.getBody().path("token").asText();
        String second = loginEmail("session7@kahedu.edu.in", "Testing-2026");

        var changed = post("/api/auth/password", first,
            object("currentPassword", "Testing-2026", "newPassword", "Secondpass-2026"));
        assertThat(changed.getStatusCode().value()).isEqualTo(204);
        assertThat(get("/api/auth/profile", first).getStatusCode().value()).isEqualTo(401);
        assertThat(get("/api/auth/profile", second).getStatusCode().value()).isEqualTo(401);
        // The old password no longer signs in; the new one does.
        assertThat(post("/api/auth/login", null,
            object("email", "session7@kahedu.edu.in", "password", "Testing-2026")).getStatusCode().value()).isEqualTo(401);
        assertThat(loginEmail("session7@kahedu.edu.in", "Secondpass-2026")).isNotBlank();
    }

    @Test
    void aWrongCurrentPasswordDoesNotEndTheSession() {
        String token = login("student2", "Android app");
        var changed = post("/api/auth/password", token,
            object("currentPassword", "Not-the-password", "newPassword", "Secondpass-2026"));
        assertThat(changed.getStatusCode().value()).isEqualTo(400);
        assertThat(get("/api/auth/profile", token).getStatusCode().value()).isEqualTo(200);
    }

    @Test
    void logoutAllRevokesEverySession() {
        String first = login("student2", "Android app");
        String second = login("student2", "Web browser");
        assertThat(post("/api/auth/logout-all", first, null).getStatusCode().value()).isEqualTo(204);
        assertThat(get("/api/auth/profile", first).getStatusCode().value()).isEqualTo(401);
        assertThat(get("/api/auth/profile", second).getStatusCode().value()).isEqualTo(401);
        // A fresh sign-in still works.
        assertThat(get("/api/auth/profile", login("student2", "Android app")).getStatusCode().value()).isEqualTo(200);
        // Without a token the route refuses.
        assertThat(post("/api/auth/logout-all", null, null).getStatusCode().value()).isEqualTo(401);
    }

    @Test
    void tamperedOrForgedTokensAreRejected() {
        String token = login("student1", "Android app");
        String[] parts = token.split("\\.");
        String badSignature = parts[0] + "." + parts[1] + "." + (parts[2].charAt(0) == 'A' ? "B" : "A") + parts[2].substring(1);
        assertThat(get("/api/auth/profile", badSignature).getStatusCode().value()).isEqualTo(401);

        String roleClaim = new String(Base64.getUrlDecoder().decode(parts[1]), StandardCharsets.UTF_8)
            .replace("\"role\":\"student\"", "\"role\":\"admin\"");
        String forgedPayload = Base64.getUrlEncoder().withoutPadding()
            .encodeToString(roleClaim.getBytes(StandardCharsets.UTF_8));
        String forged = parts[0] + "." + forgedPayload + "." + parts[2];
        assertThat(get("/api/admin/bookings", forged).getStatusCode().value()).isEqualTo(401);
    }

    @Test
    void roleAndStatusComeFromTheDatabase() {
        String admin = login("admin", "Android app");
        assertThat(get("/api/admin/bookings", admin).getStatusCode().value()).isEqualTo(200);

        // Demote the admin in the database. The token is still valid, the role is not.
        updateUser("user-3", user -> user.put("role", "student"));
        try {
            assertThat(get("/api/admin/bookings", admin).getStatusCode().value()).isEqualTo(403);
        } finally {
            updateUser("user-3", user -> user.put("role", "admin"));
        }
        assertThat(get("/api/admin/bookings", admin).getStatusCode().value()).isEqualTo(200);

        // A blocked student loses access at once.
        String student = login("student1", "Android app");
        updateUser("user-1", user -> user.put("blocked", true));
        try {
            assertThat(get("/api/auth/profile", student).getStatusCode().value()).isEqualTo(401);
        } finally {
            updateUser("user-1", user -> user.put("blocked", false));
        }
        assertThat(get("/api/auth/profile", student).getStatusCode().value()).isEqualTo(200);
    }

    @Test
    void blockingAStudentRevokesTheirSessions() {
        String student = login("student2", "Android app");
        String admin = login("admin", "Android app");
        var blocked = post("/api/admin/students/user-2/block", admin, object("reason", "Repeated no-shows"));
        assertThat(blocked.getStatusCode().value()).isEqualTo(200);
        try {
            assertThat(get("/api/auth/profile", student).getStatusCode().value()).isEqualTo(401);
            // Signing in again is refused while the account is paused.
            assertThat(post("/api/auth/login", null, object("email", "student2@kahedu.edu.in", "password", "Turf2026pass"))
                .getStatusCode().value()).isEqualTo(403);
        } finally {
            assertThat(post("/api/admin/students/user-2/unblock", admin, null).getStatusCode().value()).isEqualTo(200);
        }
        assertThat(post("/api/auth/login", null, object("email", "student2@kahedu.edu.in", "password", "Turf2026pass"))
            .getStatusCode().value()).isEqualTo(200);
    }

    private String loginEmail(String email, String password) {
        var response = post("/api/auth/login", null, object("email", email, "password", password));
        assertThat(response.getStatusCode().value()).isEqualTo(200);
        return response.getBody().path("token").asText();
    }

    private void updateUser(String id, java.util.function.Consumer<ObjectNode> change) {
        store.write(() -> {
            ObjectNode user = store.find("user", id);
            change.accept(user);
            store.put("user", id, user);
            return null;
        });
    }

    private JsonNode claims(String token) {
        try {
            byte[] payload = Base64.getUrlDecoder().decode(token.split("\\.")[1]);
            return new com.fasterxml.jackson.databind.ObjectMapper().readTree(payload);
        } catch (IOException error) {
            throw new IllegalStateException(error);
        }
    }

    private String login(String name, String device) {
        HttpHeaders headers = new HttpHeaders();
        headers.set("X-Device-Label", device);
        var response = client.exchange("/api/auth/login", HttpMethod.POST,
            new HttpEntity<>(object("email", name + "@kahedu.edu.in", "password", "Turf2026pass"), headers), JsonNode.class);
        assertThat(response.getStatusCode().value()).isEqualTo(200);
        return response.getBody().path("token").asText();
    }

    private ResponseEntity<JsonNode> post(String path, String token, ObjectNode body) {
        HttpHeaders headers = new HttpHeaders();
        if (token != null) headers.setBearerAuth(token);
        return client.exchange(path, HttpMethod.POST, new HttpEntity<>(body, headers), JsonNode.class);
    }

    private ResponseEntity<JsonNode> get(String path, String token) {
        HttpHeaders headers = new HttpHeaders();
        if (token != null) headers.setBearerAuth(token);
        return client.exchange(path, HttpMethod.GET, new HttpEntity<>(headers), JsonNode.class);
    }
}
