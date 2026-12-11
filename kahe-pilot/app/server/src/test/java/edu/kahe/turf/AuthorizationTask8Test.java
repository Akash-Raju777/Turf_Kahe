package edu.kahe.turf;

import static edu.kahe.turf.Fields.is;
import static edu.kahe.turf.Fields.object;
import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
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
 * Task 8: every endpoint the app can reach is checked against the role table.
 *
 * <p>One test per row of the table in server/README.md:
 * public reads, sign-in only routes, student routes, staff routes. A second
 * group covers the cases an attacker actually tries: no token, a tampered
 * token, a revoked token, an expired token, a booking ID from another student,
 * a notification ID from another student, a body that names another student,
 * and a paused account.
 *
 * <p>The app hides buttons that a role cannot use. These tests prove the server
 * refuses the request anyway, which is the only protection that counts.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {"turf.demo=true", "turf.demo-password=Turf2026pass",
        "turf.jwt-secret=test-only-secret-32-bytes-minimum-0123456789", "server.address=127.0.0.1"})
class AuthorizationTask8Test {
    private static final Instant NOW = Instant.parse("2026-12-08T09:46:00Z");
    private static final String TOMORROW = "2026-12-09";
    private static final ObjectMapper JSON = new ObjectMapper();

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) throws IOException {
        String externalUrl = System.getenv("TURF_TEST_DB_URL");
        if (externalUrl == null || externalUrl.isBlank()) {
            Path root = Path.of("target", "embedded-postgres-authz").toAbsolutePath();
            java.nio.file.Files.createDirectories(root);
            EmbeddedPostgres postgres = EmbeddedPostgres.builder().setOverrideWorkingDirectory(root.toFile()).start();
            registry.add("spring.datasource.url", () -> postgres.getJdbcUrl("postgres", "postgres"));
            registry.add("spring.datasource.username", () -> "postgres");
            registry.add("spring.datasource.password", () -> "");
        } else {
            registry.add("spring.datasource.url", () -> externalUrl);
            registry.add("spring.datasource.username", () -> System.getenv("TURF_TEST_DB_USER"));
            registry.add("spring.datasource.password", () -> System.getenv("TURF_TEST_DB_PASSWORD"));
        }
    }

    @TestConfiguration
    static class ServerTime {
        @Bean
        @Primary
        Clock testClock() {
            return Clock.fixed(NOW, ZoneOffset.UTC);
        }
    }

    @Autowired TestRestTemplate client;
    @Autowired JdbcTemplate sql;
    @Autowired Store store;
    @Autowired RequestLimits limits;
    private String student;
    private String other;
    private String admin;

    @BeforeEach
    void reset() {
        // The fixed clock keeps every test in the same calendar minute, so the
        // shared per-minute login budget must be cleared with the data.
        limits.reset();
        store.write(() -> {
            sql.update("delete from active_booking");
            sql.update("delete from turf_record where kind in ('booking', 'booking_request', 'audit', 'notification', 'block')");
            for (ObjectNode turf : store.list("turf")) {
                store.put("turf", turf.path("id").asText(), turf.put("enabled", true));
            }
            return null;
        });
        student = login("student1@kahedu.edu.in");
        other = login("student2@kahedu.edu.in");
        admin = login("admin@kahedu.edu.in");
    }

    // ---------------------------------------------------------------- public

    @Test
    void publicReadOnlyRoutesAnswerWithoutAToken() {
        for (String path : List.of("/api/turfs", "/api/turfs/turf-1", "/api/turfs/turf-1/slots",
            "/api/turfs/turf-1/booked-slot-ids?date=" + TOMORROW, "/api/booking-settings", "/api/blocks",
            "/api/auth/session", "/api/auth/current-user")) {
            assertThat(call(HttpMethod.GET, path, null, null, null).getStatusCode().value())
                .as(path + " should be public").isEqualTo(200);
        }
        // Registration and login are the only public writes; guest creates a cookie.
        assertThat(call(HttpMethod.POST, "/api/auth/guest", null, null, null).getStatusCode().value()).isEqualTo(201);
        assertThat(call(HttpMethod.POST, "/api/auth/logout", null, null, null).getStatusCode().value()).isEqualTo(204);
    }

    @Test
    void anInvalidTokenDoesNotBreakThePublicCatalogue() {
        // A phone that kept a stale token can still browse; only protected routes fail.
        assertThat(call(HttpMethod.GET, "/api/turfs", "not-a-jwt", null, null).getStatusCode().value()).isEqualTo(200);
    }

    // ------------------------------------------------------------ sign in only

    @Test
    void signedInAccountRoutesNeedAToken() {
        for (Map.Entry<HttpMethod, String> route : List.of(
            Map.entry(HttpMethod.GET, "/api/auth/profile"),
            Map.entry(HttpMethod.POST, "/api/auth/password"),
            Map.entry(HttpMethod.POST, "/api/auth/logout-all"),
            Map.entry(HttpMethod.POST, "/api/auth/verification/resend"),
            Map.entry(HttpMethod.POST, "/api/auth/verification/check")).stream().toList()) {
            error(call(route.getKey(), route.getValue(), null, null, null), 401, "AUTH_REQUIRED");
        }
    }

    @Test
    void signedInAccountRoutesAcceptBothRoles() {
        assertThat(call(HttpMethod.GET, "/api/auth/profile", student, null, null).getStatusCode().value()).isEqualTo(200);
        assertThat(call(HttpMethod.GET, "/api/auth/profile", admin, null, null).getStatusCode().value()).isEqualTo(200);
        assertThat(call(HttpMethod.POST, "/api/auth/logout-all", admin, null, null).getStatusCode().value()).isEqualTo(204);
    }

    // --------------------------------------------------------------- student

    @Test
    void studentRoutesNeedAToken() {
        for (Map.Entry<HttpMethod, String> route : studentRoutes()) {
            error(call(route.getKey(), route.getValue(), null, null, null), 401, "AUTH_REQUIRED");
        }
    }

    @Test
    void studentRoutesAcceptTheStudentRole() {
        assertThat(call(HttpMethod.GET, "/api/bookings", student, null, null).getStatusCode().value()).isEqualTo(200);
        assertThat(call(HttpMethod.GET, "/api/notifications", student, null, null).getStatusCode().value()).isEqualTo(200);
        assertThat(call(HttpMethod.GET, "/api/bookings/BK-does-not-exist", student, null, null).getStatusCode().value())
            .isEqualTo(404);
        assertThat(call(HttpMethod.POST, "/api/notifications/missing/read", student, null, null).getStatusCode().value())
            .isEqualTo(404);
    }

    @Test
    void adminIsRefusedEveryStudentRoute() {
        for (Map.Entry<HttpMethod, String> route : studentRoutes()) {
            error(call(route.getKey(), route.getValue(), admin, null, null), 403, "FORBIDDEN");
        }
    }

    // ----------------------------------------------------------------- staff

    @Test
    void staffRoutesNeedAToken() {
        for (Map.Entry<HttpMethod, String> route : staffRoutes()) {
            error(call(route.getKey(), route.getValue(), null, null, null), 401, "AUTH_REQUIRED");
        }
    }

    @Test
    void staffRoutesRefuseTheStudentRole() {
        for (Map.Entry<HttpMethod, String> route : staffRoutes()) {
            error(call(route.getKey(), route.getValue(), student, null, null), 403, "FORBIDDEN");
        }
    }

    @Test
    void staffReadRoutesAcceptTheAdminRole() {
        for (String path : List.of("/api/admin/bookings", "/api/admin/blocks", "/api/admin/settings",
            "/api/admin/students", "/api/admin/students/user-1/history", "/api/admin/audit-log")) {
            assertThat(call(HttpMethod.GET, path, admin, null, null).getStatusCode().value())
                .as(path + " should allow admin").isEqualTo(200);
        }
    }

    // ------------------------------------------------- tokens and ownership

    @Test
    void tamperedForgedAndRevokedTokensAreRefusedAsInvalidSession() {
        String token = student;
        String[] parts = token.split("\\.");
        String badSignature = parts[0] + "." + parts[1] + "."
            + (parts[2].charAt(0) == 'A' ? "B" : "A") + parts[2].substring(1);
        error(call(HttpMethod.GET, "/api/auth/profile", badSignature, null, null), 401, "INVALID_SESSION");

        String payload = new String(Base64.getUrlDecoder().decode(parts[1]), StandardCharsets.UTF_8)
            .replace("\"role\":\"student\"", "\"role\":\"admin\"");
        String forged = parts[0] + "."
            + Base64.getUrlEncoder().withoutPadding().encodeToString(payload.getBytes(StandardCharsets.UTF_8))
            + "." + parts[2];
        error(call(HttpMethod.GET, "/api/admin/bookings", forged, null, null), 401, "INVALID_SESSION");
        error(call(HttpMethod.GET, "/api/auth/profile", "not-a-jwt", null, null), 401, "INVALID_SESSION");

        // A real token whose session row is revoked must fail at once.
        String second = login("student1@kahedu.edu.in");
        assertThat(call(HttpMethod.GET, "/api/auth/profile", second, null, null).getStatusCode().value()).isEqualTo(200);
        assertThat(call(HttpMethod.POST, "/api/auth/logout", second, null, null).getStatusCode().value()).isEqualTo(204);
        error(call(HttpMethod.GET, "/api/auth/profile", second, null, null), 401, "INVALID_SESSION");
    }

    @Test
    void expiredTokenIsRefused() {
        String token = login("student1@kahedu.edu.in");
        String sessionId = claim(token, "jti");
        // Move the stored expiry into the past, as a 30-day-old session would be.
        sql.update("update turf_record set body = jsonb_set(body::jsonb, '{expiresAt}', '\"2000-01-01T00:00:00Z\"')::text "
            + "where kind = 'session' and id = ?", sessionId);
        error(call(HttpMethod.GET, "/api/auth/profile", token, null, null), 401, "INVALID_SESSION");
    }

    @Test
    void anotherStudentsBookingIdGivesNotFoundNeverTheirData() {
        String id = createdBooking(student);
        // The owner can read it.
        assertThat(call(HttpMethod.GET, "/api/bookings/" + id, student, null, null).getBody().path("id").asText())
            .isEqualTo(id);
        // Another student gets 404, not 403, so the ID itself reveals nothing.
        error(call(HttpMethod.GET, "/api/bookings/" + id, other, null, null), 404, "NOT_FOUND");
        // Cancelling another student's booking is refused identically.
        error(call(HttpMethod.POST, "/api/bookings/" + id + "/cancel", other, null, null), 404, "NOT_FOUND");
        // The owner still holds the booking.
        assertThat(call(HttpMethod.GET, "/api/bookings/" + id, student, null, null).getBody().path("status").asText())
            .isEqualTo("confirmed");
    }

    @Test
    void anotherStudentsNotificationCannotBeMarkedRead() {
        String bookingId = createdBooking(student);
        // Confirming a block notifies the affected student.
        ObjectNode block = object("turfId", "turf-1", "date", TOMORROW, "reason", "Maintenance");
        block.putArray("confirmedBookingIds").add(bookingId);
        var createNotification = call(HttpMethod.POST, "/api/admin/blocks", admin, block, null);
        assertThat(createNotification.getStatusCode().value()).isEqualTo(201);
        List<ObjectNode> notifications = store.list("notification").stream()
            .filter(row -> is(row, "userId", "user-1")).toList();
        assertThat(notifications).isNotEmpty();
        String notificationId = notifications.get(0).path("id").asText();

        assertThat(call(HttpMethod.POST, "/api/notifications/" + notificationId + "/read", student, null, null)
            .getStatusCode().value()).isEqualTo(204);
        // student2 must not be able to touch student1's notification.
        error(call(HttpMethod.POST, "/api/notifications/" + notificationId + "/read", other, null, null), 404, "NOT_FOUND");
        error(call(HttpMethod.POST, "/api/notifications/does-not-exist/read", student, null, null), 404, "NOT_FOUND");
    }

    @Test
    void aBodyCannotChooseAnotherStudentForABooking() {
        // Task 9: an unknown field is refused outright instead of being ignored,
        // so a body can never even suggest booking for someone else.
        ObjectNode body = reservation(TOMORROW, 0).put("studentId", "user-2");
        var response = call(HttpMethod.POST, "/api/bookings", student, body, Map.of("X-Turf-Rules-Agreed", "true"));
        assertThat(response.getStatusCode().value()).isEqualTo(400);
        assertThat(response.getBody().path("code").asText()).isEqualTo("INVALID_INPUT");
        assertThat(response.getBody().path("fieldErrors").path("studentId").asText()).isNotBlank();
        // Nothing was created, and the signed-in student has no booking either.
        assertThat(sql.queryForObject("select count(*) from active_booking", Integer.class)).isZero();
        assertThat(call(HttpMethod.GET, "/api/bookings", student, null, null).getBody()).isEmpty();
    }

    @Test
    void blockedStudentLosesAccessImmediately() {
        String id = createdBooking(student);
        assertThat(id).isNotBlank();
        assertThat(call(HttpMethod.POST, "/api/admin/students/user-1/block", admin,
            object("reason", "Sports office review"), null).getStatusCode().value()).isEqualTo(200);

        // The old, signed token is refused now: role and status come from the row.
        error(call(HttpMethod.GET, "/api/bookings", student, null, null), 401, "INVALID_SESSION");
        error(call(HttpMethod.POST, "/api/bookings", student, reservation(TOMORROW, 1),
            Map.of("X-Turf-Rules-Agreed", "true")), 401, "INVALID_SESSION");
        // And a fresh sign-in is refused with the reason the app shows.
        error(call(HttpMethod.POST, "/api/auth/login", null,
            object("email", "student1@kahedu.edu.in", "password", "Turf2026pass"), null), 403, "STUDENT_BLOCKED");

        // Put the seed account back so later tests and a local run are unchanged.
        assertThat(call(HttpMethod.POST, "/api/admin/students/user-1/unblock", admin, null, null)
            .getStatusCode().value()).isEqualTo(200);
    }

    // ---------------------------------------------------------------- helpers

    private List<Map.Entry<HttpMethod, String>> studentRoutes() {
        return List.of(
            Map.entry(HttpMethod.GET, "/api/bookings"),
            Map.entry(HttpMethod.GET, "/api/bookings/BK-2026-000001"),
            Map.entry(HttpMethod.POST, "/api/bookings"),
            Map.entry(HttpMethod.POST, "/api/bookings/BK-2026-000001/cancel"),
            Map.entry(HttpMethod.GET, "/api/notifications"),
            Map.entry(HttpMethod.POST, "/api/notifications/notice-1/read"));
    }

    private List<Map.Entry<HttpMethod, String>> staffRoutes() {
        return List.of(
            Map.entry(HttpMethod.GET, "/api/admin/bookings"),
            Map.entry(HttpMethod.POST, "/api/admin/bookings"),
            Map.entry(HttpMethod.POST, "/api/admin/bookings/BK-2026-000001/cancel"),
            Map.entry(HttpMethod.POST, "/api/admin/bookings/BK-2026-000001/move"),
            Map.entry(HttpMethod.POST, "/api/admin/turfs"),
            Map.entry(HttpMethod.PATCH, "/api/admin/turfs/turf-1"),
            Map.entry(HttpMethod.DELETE, "/api/admin/turfs/turf-1"),
            Map.entry(HttpMethod.PUT, "/api/admin/turfs/turf-1/enabled"),
            Map.entry(HttpMethod.POST, "/api/admin/slots"),
            Map.entry(HttpMethod.PATCH, "/api/admin/slots/slot-1"),
            Map.entry(HttpMethod.DELETE, "/api/admin/slots/slot-1"),
            Map.entry(HttpMethod.GET, "/api/admin/blocks"),
            Map.entry(HttpMethod.POST, "/api/admin/blocks"),
            Map.entry(HttpMethod.DELETE, "/api/admin/blocks/block-1"),
            Map.entry(HttpMethod.GET, "/api/admin/settings"),
            Map.entry(HttpMethod.PUT, "/api/admin/settings/dailyLimit"),
            Map.entry(HttpMethod.GET, "/api/admin/students"),
            Map.entry(HttpMethod.GET, "/api/admin/students/user-1/history"),
            Map.entry(HttpMethod.POST, "/api/admin/students/user-1/block"),
            Map.entry(HttpMethod.POST, "/api/admin/students/user-1/unblock"),
            Map.entry(HttpMethod.POST, "/api/admin/students/user-1/verify"),
            Map.entry(HttpMethod.PUT, "/api/admin/students/user-1/academic-record"),
            Map.entry(HttpMethod.POST, "/api/admin/students/user-1/flag"),
            Map.entry(HttpMethod.GET, "/api/admin/audit-log"));
    }

    private String createdBooking(String token) {
        var response = call(HttpMethod.POST, "/api/bookings", token, reservation(TOMORROW, 0),
            Map.of("X-Turf-Rules-Agreed", "true"));
        assertThat(response.getStatusCode().value()).isEqualTo(201);
        return response.getBody().path("booking").path("id").asText();
    }

    private String login(String email) {
        var response = call(HttpMethod.POST, "/api/auth/login", null,
            object("email", email, "password", "Turf2026pass"), null);
        assertThat(response.getStatusCode().value()).isEqualTo(200);
        return response.getBody().path("token").asText();
    }

    private ObjectNode reservation(String date, int order) {
        int weekday = LocalDate.parse(date).getDayOfWeek().getValue() % 7;
        return object("turfId", "turf-1", "sport", "5-a-side Football", "date", date,
            "slotId", "slot-turf-1-" + weekday + "-" + order);
    }

    /** Reads one claim from a JWT payload without verifying it (the server did that). */
    private static String claim(String token, String name) {
        try {
            String payload = new String(Base64.getUrlDecoder().decode(token.split("\\.")[1]), StandardCharsets.UTF_8);
            return JSON.readTree(payload).path(name).asText();
        } catch (IOException error) {
            throw new IllegalStateException(error);
        }
    }

    private ResponseEntity<JsonNode> call(HttpMethod method, String path, String token, ObjectNode body,
        Map<String, String> extra) {
        HttpHeaders headers = new HttpHeaders();
        if (token != null) headers.setBearerAuth(token);
        if (extra != null) extra.forEach(headers::set);
        return client.exchange(path, method, new HttpEntity<>(body, headers), JsonNode.class);
    }

    private void error(ResponseEntity<JsonNode> response, int status, String code) {
        assertThat(response.getStatusCode().value()).isEqualTo(status);
        assertThat(response.getBody().path("code").asText()).isEqualTo(code);
        assertThat(response.getBody().path("message").asText()).isNotBlank();
    }
}
