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
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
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
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/**
 * Task 9 — request validation, end to end over HTTP.
 *
 * Every refusal below must be a calm 400 (or 413) with {@code code}, a
 * {@code message} a student can read, and a {@code fieldErrors} map the app can
 * show next to the field. Nothing ever echoes an exception, a class name or a
 * stack trace.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {"turf.demo=true", "turf.demo-password=Turf2026pass",
        "turf.jwt-secret=validation-task9-test-secret-32-bytes-0123456789", "server.address=127.0.0.1"})
class ValidationTask9Test {
    // 15:16 on Tuesday in Kolkata. Slot 0 has closed and slot 1 is still available.
    private static final Instant NOW = Instant.parse("2026-12-08T09:46:00Z");
    private static final String TODAY = "2026-12-08";
    private static final String TOMORROW = "2026-12-09";

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) throws IOException {
        Path root = Path.of("target", "embedded-postgres-validation").toAbsolutePath();
        java.nio.file.Files.createDirectories(root);
        EmbeddedPostgres postgres = EmbeddedPostgres.builder().setOverrideWorkingDirectory(root.toFile()).start();
        registry.add("spring.datasource.url", () -> postgres.getJdbcUrl("postgres", "postgres"));
        registry.add("spring.datasource.username", () -> "postgres");
        registry.add("spring.datasource.password", () -> "");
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
    @Autowired RequestLimits limits;

    @BeforeEach
    void resetBookingsAndLimits() {
        limits.reset();
        sql.update("delete from active_booking");
        sql.update("delete from turf_record where kind in ('booking', 'booking_request', 'audit', 'notification', 'block')");
    }

    @Test
    void missingEmptyAndBlankFieldsAreNamedInTheAnswer() {
        // Nothing at all.
        var empty = raw("/api/auth/login", null, "{}");
        field(empty, 400, "email");
        field(empty, 400, "password");
        // A literal JSON null is not a missing request body, so validate it explicitly too.
        var nullBody = raw("/api/auth/login", null, "null");
        field(nullBody, 400, "input");
        // Null values are the same as missing ones.
        var nulls = raw("/api/auth/login", null, "{\"email\":null,\"password\":null}");
        field(nulls, 400, "email");
        field(nulls, 400, "password");
        // Blank text fails too.
        var blank = post("/api/auth/login", null, object("email", "   ", "password", "  "));
        field(blank, 400, "email");
        assertThat(blank.getBody().path("fieldErrors").path("password").asText()).isNotBlank();
        // The message is written for a student, not a validator.
        assertThat(empty.getBody().path("message").asText()).doesNotContainIgnoringCase("exception")
            .doesNotContainIgnoringCase("null").doesNotContainIgnoringCase("constraint");
    }

    @Test
    void wrongTypesAndUnknownFieldsAreRefusedByName() {
        // A number where an email belongs.
        var wrongType = raw("/api/auth/login", null, "{\"email\":123,\"password\":\"Turf2026pass\"}");
        field(wrongType, 400, "email");
        // A field the API never accepted, the shape a future OTP would use.
        var unknown = post("/api/auth/login", null,
            object("email", "student1@kahedu.edu.in", "password", "Turf2026pass", "otp", "123456"));
        field(unknown, 400, "otp");
        // A real sign-in still works, so nothing else changed.
        assertThat(post("/api/auth/login", null,
            object("email", "student1@kahedu.edu.in", "password", "Turf2026pass")).getStatusCode().value()).isEqualTo(200);
    }

    @Test
    void oversizedAndBrokenBodiesAreRefused() {
        var huge = raw("/api/auth/login", null, "{\"email\":\"student1@kahedu.edu.in\",\"password\":\"" + "a".repeat(300_000) + "\"}");
        assertThat(huge.getStatusCode().value()).isEqualTo(413);
        assertThat(huge.getBody().path("code").asText()).isEqualTo("PAYLOAD_TOO_LARGE");
        assertThat(huge.getBody().path("message").asText()).isNotBlank();
        // Broken JSON is a calm 400 in every profile.
        var broken = raw("/api/auth/login", null, "{\"email\":");
        assertThat(broken.getStatusCode().value()).isEqualTo(400);
        assertThat(broken.getBody().path("code").asText()).isEqualTo("INVALID_INPUT");
        assertThat(broken.getBody().has("trace")).isFalse();
        assertThat(broken.getBody().has("stackTrace")).isFalse();
    }

    @Test
    void registrationChecksEveryFieldItAccepts() {
        var scriptTag = register(r -> r.put("fullName", "<script>alert(1)</script>"));
        field(scriptTag, 400, "fullName");
        var longName = register(r -> r.put("fullName", "A".repeat(200)));
        field(longName, 400, "fullName");
        var wrongDomain = register(r -> r.put("email", "intruder@gmail.com"));
        field(wrongDomain, 400, "email");
        var badRoll = register(r -> r.put("rollNumber", "ROLL<>BAD"));
        field(badRoll, 400, "rollNumber");
        var missingRoll = register(r -> r.putNull("rollNumber"));
        field(missingRoll, 400, "rollNumber");
        var badYear = register(r -> r.put("admissionYear", 1500));
        field(badYear, 400, "admissionYear");
        var badDuration = register(r -> r.put("programmeDurationYears", 25));
        field(badDuration, 400, "programmeDurationYears");
        var missingDuration = register(r -> {
            r.remove("programmeDurationYears");
            return r;
        });
        field(missingDuration, 400, "programmeDurationYears");
        var booleanYear = raw("/api/auth/register", null,
            "{\"fullName\":\"Riya Kumar\",\"email\":\"riya@kahedu.edu.in\",\"password\":\"Testing-2026\","
                + "\"rollNumber\":\"25CS999\",\"departmentId\":\"cse\",\"programmeId\":\"be-cse\","
                + "\"programmeDurationYears\":\"four\",\"admissionYear\":2025}");
        field(booleanYear, 400, "programmeDurationYears");
        // A valid registration is untouched by all of the above.
        var validRegistration = post("/api/auth/register", null,
            object("fullName", "Riya Kumar", "email", "riya@kahedu.edu.in", "password", "Testing-2026",
                "rollNumber", "25CS999", "departmentId", "cse", "programmeId", "be-cse",
                "programmeDurationYears", 4, "admissionYear", 2025));
        assertThat(validRegistration.getStatusCode().value()).isEqualTo(201);
    }

    @Test
    void bookingInputIsCheckedBeforeTheRulesRun() {
        String token = login("student1");
        // A malformed date is a field error, not a rule conflict.
        field(booking(token, object("turfId", "turf-1", "sport", "5-a-side Football", "date", "2026-99-99",
            "slotId", "slot-turf-1-2-1")), 400, "date");
        field(booking(token, object("turfId", "turf-1", "sport", "5-a-side Football", "date", "not-a-date",
            "slotId", "slot-turf-1-2-1")), 400, "date");
        field(booking(token, object("turfId", "  ", "sport", "5-a-side Football", "date", TOMORROW,
            "slotId", "slot-turf-1-2-1")), 400, "turfId");
        // Booking rules are unchanged: past, closed, outside window, wrong slot.
        conflict(booking(token, object("turfId", "turf-1", "sport", "5-a-side Football", "date", "2026-12-07",
            "slotId", "slot-turf-1-1-0")), 409, "PAST_SLOT");
        conflict(booking(token, object("turfId", "turf-1", "sport", "5-a-side Football", "date", TODAY,
            "slotId", "slot-turf-1-2-0")), 409, "BOOKING_CLOSED");
        conflict(booking(token, object("turfId", "turf-1", "sport", "5-a-side Football", "date", "2026-12-16",
            "slotId", "slot-turf-1-3-0")), 409, "OUTSIDE_BOOKING_WINDOW");
        conflict(booking(token, object("turfId", "turf-1", "sport", "5-a-side Football", "date", TOMORROW,
            "slotId", "slot-turf-1-1-0")), 409, "SLOT_UNAVAILABLE");
        // A body cannot smuggle in a student ID or an OTP field.
        field(booking(token, reservation().put("studentId", "user-2")), 400, "studentId");
        field(booking(token, reservation().put("otp", "123456")), 400, "otp");
        // The valid booking still works.
        assertThat(booking(token, reservation()).getStatusCode().value()).isEqualTo(201);
    }

    @Test
    void profileAndPasswordEditsAreNamedFieldByField() {
        String token = login("student1");
        field(call(HttpMethod.PATCH, "/api/auth/profile", token, object("name", "<b>Bold</b>")), 400, "name");
        field(call(HttpMethod.PATCH, "/api/auth/profile", token, object("name", "A")), 400, "name");
        var patched = call(HttpMethod.PATCH, "/api/auth/profile", token, object("name", "  Riya   Kumar  "));
        assertThat(patched.getStatusCode().value()).isEqualTo(200);
        assertThat(patched.getBody().path("name").asText()).isEqualTo("Riya Kumar");

        field(call(HttpMethod.POST, "/api/auth/password", token,
            object("currentPassword", "Wrong-Pass-2026", "newPassword", "Testing-2026")), 400, "currentPassword");
        field(call(HttpMethod.POST, "/api/auth/password", token,
            object("currentPassword", "Turf2026pass", "newPassword", "short")), 400, "newPassword");
    }

    @Test
    void adminInputsAndQueryFiltersAreChecked() {
        String admin = login("admin");
        // Query filters: dates, enums, booleans and limits.
        field(get("/api/admin/bookings?status=hacked", admin), 400, "status");
        field(get("/api/admin/bookings?date=not-a-date", admin), 400, "date");
        field(get("/api/admin/audit-log?limit=5000", admin), 400, "limit");
        field(get("/api/admin/audit-log?limit=-5", admin), 400, "limit");
        field(get("/api/admin/students?blocked=yes", admin), 400, "blocked");
        field(get("/api/admin/students?needsVerification=perhaps", admin), 400, "needsVerification");
        field(get("/api/admin/students?search=" + "x".repeat(300), admin), 400, "search");
        field(get("/api/admin/bookings?unexpected=true", admin), 400, "unexpected");
        field(get("/api/admin/bookings?turfId=../admin", admin), 400, "turfId");
        field(get("/api/turfs/turf-1/slots?weekday=9", admin), 400, "weekday");
        // A booking the staff creates names its own fields.
        field(call(HttpMethod.POST, "/api/admin/bookings", admin,
            reservation().put("studentId", "user-2").put("reason", "no")), 400, "reason");
        field(call(HttpMethod.POST, "/api/admin/students/user-1/flag", admin, object("reason", "<script>")),
            400, "reason");
        field(call(HttpMethod.POST, "/api/admin/students/user-1/block", admin,
            object("reason", "Repeated no-shows", "until", "2026-13-40")), 400, "until");
        // Reasonable staff input still lands.
        var blocked = call(HttpMethod.POST, "/api/admin/students/user-2/block", admin,
            object("reason", "Repeated no-shows", "until", "2026-12-31"));
        assertThat(blocked.getStatusCode().value()).isEqualTo(200);
        call(HttpMethod.POST, "/api/admin/students/user-2/unblock", admin, null);
    }

    @Test
    void unicodeSurvivesButControlCharactersDoNot() {
        String token = login("student1");
        var patched = call(HttpMethod.PATCH, "/api/auth/profile", token, object("name", " Priya ம. \uD83D\uDE00 "));
        assertThat(patched.getStatusCode().value()).isEqualTo(200);
        assertThat(patched.getBody().path("name").asText()).isEqualTo("Priya ம. \uD83D\uDE00");
        // A control character in a display field is refused, not stored.
        field(call(HttpMethod.PATCH, "/api/auth/profile", token, object("name", "Bad\u0007Name")), 400, "name");
    }

    // ---------------------------------------------------------------- helpers

    private ObjectNode reservation() {
        int weekday = LocalDate.parse(TOMORROW).getDayOfWeek().getValue() % 7;
        return object("turfId", "turf-1", "sport", "5-a-side Football", "date", TOMORROW,
            "slotId", "slot-turf-1-" + weekday + "-1");
    }

    private ResponseEntity<JsonNode> register(java.util.function.UnaryOperator<ObjectNode> change) {
        ObjectNode body = object("fullName", "Riya Kumar", "email", "riya@kahedu.edu.in",
            "password", "Testing-2026", "rollNumber", "25CS999", "departmentId", "cse",
            "programmeId", "be-cse", "programmeDurationYears", 4, "admissionYear", 2025);
        change.apply(body);
        return post("/api/auth/register", null, body);
    }

    private ResponseEntity<JsonNode> booking(String token, ObjectNode body) {
        return call(HttpMethod.POST, "/api/bookings", token, body);
    }

    private String login(String name) {
        var response = post("/api/auth/login", null,
            object("email", name + "@kahedu.edu.in", "password", "Turf2026pass"));
        assertThat(response.getStatusCode().value()).isEqualTo(200);
        return response.getBody().path("token").asText();
    }

    private ResponseEntity<JsonNode> post(String path, String token, ObjectNode body) {
        return call(HttpMethod.POST, path, token, body);
    }

    private ResponseEntity<JsonNode> raw(String path, String token, String body) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        if (token != null) headers.setBearerAuth(token);
        return client.exchange(path, HttpMethod.POST, new HttpEntity<>(body, headers), JsonNode.class);
    }

    private ResponseEntity<JsonNode> call(HttpMethod method, String path, String token, ObjectNode body) {
        HttpHeaders headers = new HttpHeaders();
        if (token != null) headers.setBearerAuth(token);
        if (body != null && path.endsWith("/bookings") && method == HttpMethod.POST) {
            headers.set("X-Turf-Rules-Agreed", "true");
        }
        return client.exchange(path, method, new HttpEntity<>(body, headers), JsonNode.class);
    }

    private ResponseEntity<JsonNode> get(String path, String token) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token);
        return client.exchange(path, HttpMethod.GET, new HttpEntity<>(headers), JsonNode.class);
    }

    /** Asserts one calm, named field error and nothing that leaks internals. */
    private void field(ResponseEntity<JsonNode> response, int status, String fieldName) {
        assertThat(response.getStatusCode().value()).isEqualTo(status);
        JsonNode body = response.getBody();
        assertThat(body.path("code").asText()).isEqualTo("INVALID_INPUT");
        assertThat(body.path("message").asText()).isNotBlank()
            .doesNotContainIgnoringCase("exception").doesNotContainIgnoringCase("sql");
        assertThat(body.path("fieldErrors").path(fieldName).asText()).isNotBlank()
            .doesNotContainIgnoringCase("exception").doesNotContainIgnoringCase("sql");
        assertThat(body.has("trace")).isFalse();
        assertThat(body.has("stackTrace")).isFalse();
    }

    private void conflict(ResponseEntity<JsonNode> response, int status, String code) {
        assertThat(response.getStatusCode().value()).isEqualTo(status);
        assertThat(response.getBody().path("code").asText()).isEqualTo(code);
        assertThat(response.getBody().path("message").asText()).isNotBlank();
    }
}
