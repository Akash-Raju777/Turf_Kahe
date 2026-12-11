package edu.kahe.turf;

import static edu.kahe.turf.Fields.object;
import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import java.io.IOException;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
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

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {"turf.demo=true", "turf.demo-password=Turf2026pass",
        "turf.jwt-secret=test-only-secret-32-bytes-minimum-0123456789", "server.address=127.0.0.1"})
class TurfApiIntegrationTest {
    // 15:16 on Tuesday in Kolkata. Slot 0 has closed and slot 1 is still available.
    private static final Instant NOW = Instant.parse("2026-12-08T09:46:00Z");
    private static final String TODAY = "2026-12-08";
    private static final String TOMORROW = "2026-12-09";

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) throws IOException {
        String externalUrl = System.getenv("TURF_TEST_DB_URL");
        if (externalUrl == null || externalUrl.isBlank()) {
            Path root = Path.of("target", "embedded-postgres").toAbsolutePath();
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
    private String student;
    private String other;
    private String admin;

    @BeforeEach
    void resetBookings() {
        store.write(() -> {
            sql.update("delete from active_booking");
            sql.update("delete from turf_record where kind in ('booking', 'booking_request', 'audit', 'notification', 'block')");
            for (ObjectNode turf : store.list("turf")) {
                store.put("turf", turf.path("id").asText(), turf.put("enabled", true));
            }
            return null;
        });
        student = login("student1");
        other = login("student2");
        admin = login("admin");
    }

    @Test
    void twentyConcurrentStudentsCanReserveOneSlotOnlyOnce() throws Exception {
        List<String> tokens;
        try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
            tokens = java.util.stream.IntStream.range(0, 20).mapToObj(number -> register("race" + number)).toList();
            CountDownLatch ready = new CountDownLatch(20);
            CountDownLatch start = new CountDownLatch(1);
            List<CompletableFuture<ResponseEntity<JsonNode>>> pending = java.util.stream.IntStream.range(0, 20)
                .mapToObj(index -> CompletableFuture.supplyAsync(() -> {
                    ready.countDown();
                    try {
                        if (!start.await(10, TimeUnit.SECONDS)) throw new IllegalStateException("Race start timed out");
                    } catch (InterruptedException error) {
                        Thread.currentThread().interrupt();
                        throw new IllegalStateException(error);
                    }
                    return create(tokens.get(index), reservation(TOMORROW, 0), "race-" + index);
                }, pool)).toList();
            assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
            start.countDown();
            CompletableFuture.allOf(pending.toArray(CompletableFuture[]::new)).get(30, TimeUnit.SECONDS);
            var responses = pending.stream().map(CompletableFuture::join).toList();
            assertThat(responses.stream().filter(response -> response.getStatusCode().value() == 201)).hasSize(1);
            assertThat(responses.stream().filter(response -> response.getStatusCode().value() == 409)
                .map(response -> response.getBody().path("code").asText())).containsExactlyElementsOf(java.util.Collections.nCopies(19, "SLOT_TAKEN"));
        }
        assertThat(sql.queryForObject("select count(*) from active_booking", Integer.class)).isEqualTo(1);
        assertThat(call(HttpMethod.GET, "/api/admin/bookings", admin, null, null).getBody()).hasSize(1);
    }

    @Test
    void replayReturnsOriginalBookingAndChangedInputConflicts() {
        ObjectNode request = reservation(TOMORROW, 0);
        var created = create(student, request, "same-request");
        assertThat(created.getStatusCode().value()).isEqualTo(201);
        assertThat(create(student, request, "same-request").getBody()).isEqualTo(created.getBody());
        error(create(student, reservation(TOMORROW, 1), "same-request"), 409, "IDEMPOTENCY_KEY_REUSED");
        error(create(student, reservation(TOMORROW, 1), "new-request"), 409, "DAILY_LIMIT");
        String id = created.getBody().path("booking").path("id").asText();
        assertThat(call(HttpMethod.POST, "/api/bookings/" + id + "/cancel", student, null, null).getStatusCode().value()).isEqualTo(200);
        assertThat(create(student, request, "same-request").getBody()).isEqualTo(created.getBody());
        assertThat(create(other, request, "same-request").getStatusCode().value()).isEqualTo(201);
    }

    @Test
    void serverAppliesKolkataClockWindowCutoffDisabledAndBlockedChecks() {
        error(create(student, reservation("2026-12-07", 0), null), 409, "PAST_SLOT");
        error(create(student, reservation(TODAY, 0), null), 409, "BOOKING_CLOSED");
        error(create(student, reservation("2026-12-16", 0), null), 409, "OUTSIDE_BOOKING_WINDOW");
        assertThat(create(student, reservation("2026-12-15", 0), null).getStatusCode().value()).isEqualTo(201);
        call(HttpMethod.PUT, "/api/admin/turfs/turf-1/enabled", admin, object("enabled", false), null);
        error(create(student, reservation(TOMORROW, 0), null), 409, "TURF_CLOSED");
        call(HttpMethod.PUT, "/api/admin/turfs/turf-1/enabled", admin, object("enabled", true), null);
        var blocked = call(HttpMethod.POST, "/api/admin/blocks", admin,
            object("turfId", "turf-1", "date", TOMORROW, "reason", "Maintenance"), null);
        assertThat(blocked.getStatusCode().value()).isEqualTo(201);
        error(create(student, reservation(TOMORROW, 0), null), 409, "SLOT_BLOCKED");
        var mismatched = reservation(TOMORROW, 0).put("slotId", reservation(TODAY, 0).path("slotId").asText());
        error(create(student, mismatched, null), 409, "SLOT_UNAVAILABLE");
    }

    @Test
    void studentGets403AcrossStaffRoutes() {
        Map<HttpMethod, List<String>> routes = Map.of(
            HttpMethod.GET, List.of("bookings", "blocks", "settings", "students", "students/user-1/history", "audit-log"),
            HttpMethod.POST, List.of("turfs", "slots", "bookings", "bookings/test/cancel", "bookings/test/move",
                "blocks", "students/user-1/block", "students/user-1/unblock", "students/user-1/verify", "students/user-1/flag"),
            HttpMethod.PUT, List.of("turfs/turf-1/enabled", "settings/dailyLimit", "students/user-1/academic-record"),
            HttpMethod.PATCH, List.of("turfs/turf-1", "slots/test"),
            HttpMethod.DELETE, List.of("turfs/turf-1", "slots/test", "blocks/test"));
        routes.forEach((method, paths) -> paths.forEach(path ->
            error(call(method, "/api/admin/" + path, student, null, null), 403, "FORBIDDEN")));
        error(call(HttpMethod.GET, "/api/admin/bookings", null, null, null), 401, "AUTH_REQUIRED");
    }

    @Test
    void movesCancellationsAndConfirmedBlocksWriteAuditsAndNotifications() {
        var first = create(student, reservation(TOMORROW, 0), null);
        assertThat(first.getStatusCode().value()).isEqualTo(201);
        String id = first.getBody().path("booking").path("id").asText();
        ObjectNode move = object("newTurfId", "turf-1", "newDate", TOMORROW,
            "newSlotId", reservation(TOMORROW, 1).path("slotId").asText(), "reason", "Staff adjustment");
        var moved = call(HttpMethod.POST, "/api/admin/bookings/" + id + "/move", admin, move, null);
        assertThat(moved.getStatusCode().value()).isEqualTo(200);
        assertThat(moved.getBody().path("slotStart").asText()).isEqualTo("16:45");

        ObjectNode block = object("turfId", "turf-1", "date", TOMORROW, "reason", "Maintenance");
        var preview = call(HttpMethod.POST, "/api/admin/blocks", admin, block, null);
        error(preview, 409, "BLOCK_CONFIRMATION_REQUIRED");
        assertThat(preview.getBody().path("affectedBookingIds").get(0).asText()).isEqualTo(id);
        block.putArray("confirmedBookingIds").add(id);
        var confirmed = call(HttpMethod.POST, "/api/admin/blocks", admin, block, null);
        assertThat(confirmed.getStatusCode().value()).isEqualTo(201);
        assertThat(call(HttpMethod.GET, "/api/bookings/" + id, student, null, null).getBody().path("status").asText())
            .isEqualTo("cancelled_by_admin");

        var second = create(student, reservation(TODAY, 1), null);
        assertThat(second.getStatusCode().value()).isEqualTo(201);
        String secondId = second.getBody().path("booking").path("id").asText();
        var cancelled = call(HttpMethod.POST, "/api/admin/bookings/" + secondId + "/cancel", admin,
            object("reason", "Campus event"), null);
        assertThat(cancelled.getStatusCode().value()).isEqualTo(200);
        assertThat(cancelled.getBody().path("status").asText()).isEqualTo("cancelled_by_admin");

        var audit = call(HttpMethod.GET, "/api/admin/audit-log", admin, null, null).getBody();
        assertThat(audit).extracting(row -> row.path("action").asText())
            .contains("admin_move_booking", "create_block", "admin_cancel_booking");
        var notifications = call(HttpMethod.GET, "/api/notifications", student, null, null).getBody();
        assertThat(notifications).extracting(row -> row.path("type").asText())
            .contains("booking_moved", "slot_blocked", "booking_cancelled");
        assertThat(sql.queryForObject("select count(*) from active_booking", Integer.class)).isZero();
    }

    @Test
    void studentAgreementAndVerifiedEmailAreRequired() {
        error(call(HttpMethod.POST, "/api/bookings", student, reservation(TOMORROW, 0), null), 400, "AGREEMENT_REQUIRED");
        String pending = register("unverified", false);
        error(create(pending, reservation(TOMORROW, 0), null), 403, "EMAIL_UNVERIFIED");
    }

    private String login(String name) {
        var response = call(HttpMethod.POST, "/api/auth/login", null,
            object("email", name + "@kahedu.edu.in", "password", "Turf2026pass"), null);
        assertThat(response.getStatusCode().value()).isEqualTo(200);
        assertThat(response.getBody().path("user").has("passwordHash")).isFalse();
        return response.getBody().path("token").asText();
    }

    private String register(String login) {
        return register(login, true);
    }

    private String register(String login, boolean verify) {
        var response = call(HttpMethod.POST, "/api/auth/register", null, object("fullName", "Demo " + login,
            "email", login + "@kahedu.edu.in", "password", "Testing-2026", "rollNumber", login, "departmentId", "cse",
            "programmeId", "be-cse", "programmeDurationYears", 4, "admissionYear", 2025), null);
        assertThat(response.getStatusCode().value()).isEqualTo(201);
        String token = response.getBody().path("token").asText();
        if (verify) {
            var verified = call(HttpMethod.POST, "/api/auth/verification/check", token, null, null);
            assertThat(verified.getBody().path("verified").asBoolean()).isTrue();
        }
        return token;
    }

    private ObjectNode reservation(String date, int order) {
        int weekday = LocalDate.parse(date).getDayOfWeek().getValue() % 7;
        return object("turfId", "turf-1", "sport", "5-a-side Football", "date", date,
            "slotId", "slot-turf-1-" + weekday + "-" + order);
    }

    private ResponseEntity<JsonNode> create(String user, ObjectNode body, String key) {
        Map<String, String> headers = new HashMap<>();
        headers.put("X-Turf-Rules-Agreed", "true");
        if (key != null) headers.put("Idempotency-Key", key);
        return call(HttpMethod.POST, "/api/bookings", user, body, headers);
    }

    private ResponseEntity<JsonNode> call(HttpMethod method, String path, String token, ObjectNode body, Map<String, String> extra) {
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
