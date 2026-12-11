package edu.kahe.turf;

import static edu.kahe.turf.Fields.object;
import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import java.io.IOException;
import java.nio.file.Path;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/**
 * Sends SQL injection payloads to login, registration, booking and admin search.
 * Every payload must be treated as plain text: a normal API error, never a 500
 * and never a database effect.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {"turf.demo=true", "turf.demo-password=Turf2026pass",
        "turf.jwt-secret=sql-injection-test-secret-32-bytes-0123456789", "server.address=127.0.0.1"})
class SqlInjectionTest {
    private static final String CLASSIC = "' OR '1'='1";
    private static final String DROP = "'; DROP TABLE turf_record;--";
    private static final String UNION = "' UNION SELECT body FROM turf_record--";

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) throws IOException {
        Path root = Path.of("target", "embedded-postgres-sqli").toAbsolutePath();
        java.nio.file.Files.createDirectories(root);
        EmbeddedPostgres postgres = EmbeddedPostgres.builder().setOverrideWorkingDirectory(root.toFile()).start();
        registry.add("spring.datasource.url", () -> postgres.getJdbcUrl("postgres", "postgres"));
        registry.add("spring.datasource.username", () -> "postgres");
        registry.add("spring.datasource.password", () -> "");
    }

    @Autowired TestRestTemplate client;
    @Autowired JdbcTemplate sql;

    @Test
    void loginTreatsSqlPayloadsAsPlainText() {
        error(post("/api/auth/login", null, object("email", CLASSIC, "password", CLASSIC)), 400, "INVALID_INPUT");
        error(post("/api/auth/login", null, object("email", DROP, "password", "Turf2026pass")), 400, "INVALID_INPUT");
        error(post("/api/auth/login", null,
            object("email", "student1@kahedu.edu.in", "password", CLASSIC)), 401, "INVALID_CREDENTIALS");
        error(post("/api/auth/login", null,
            object("email", "student1@kahedu.edu.in" + UNION, "password", "Turf2026pass")), 400, "INVALID_INPUT");
        // The real account still works, so nothing was changed in the database.
        assertThat(post("/api/auth/login", null,
            object("email", "student1@kahedu.edu.in", "password", "Turf2026pass")).getStatusCode().value()).isEqualTo(200);
    }

    @Test
    void registrationStoresPayloadAsPlainText() {
        String name = "'; DROP TABLE turf_record;--";
        var created = post("/api/auth/register", null, registration("inject1", name));
        assertThat(created.getStatusCode().value()).isEqualTo(201);
        String token = created.getBody().path("token").asText();
        var profile = get("/api/auth/profile", token);
        assertThat(profile.getStatusCode().value()).isEqualTo(200);
        assertThat(profile.getBody().path("name").asText()).isEqualTo(name);
        assertThat(sql.queryForObject("select count(*) from turf_record", Integer.class)).isPositive();
    }

    @Test
    void bookingRejectsSqlPayloads() {
        String token = login("student1");
        java.time.LocalDate day = java.time.LocalDate.now(java.time.ZoneId.of("Asia/Kolkata")).plusDays(1);
        String date = day.toString();
        String slot = "slot-turf-1-" + (day.getDayOfWeek().getValue() % 7) + "-0";
        error(booking(token, object("turfId", "turf-1" + UNION, "sport", "5-a-side Football",
            "date", date, "slotId", slot)), 404, "NOT_FOUND");
        error(booking(token, object("turfId", "turf-1", "sport", "5-a-side Football",
            "date", date, "slotId", DROP)), 404, "NOT_FOUND");
        error(booking(token, object("turfId", "turf-1", "sport", DROP,
            "date", date, "slotId", slot)), 400, "INVALID_INPUT");
        error(booking(token, object("turfId", "turf-1", "sport", "5-a-side Football",
            "date", date + "' OR '1'='1", "slotId", slot)), 400, "INVALID_INPUT");
        assertThat(sql.queryForObject("select count(*) from turf_record where kind = 'booking'", Integer.class)).isZero();
    }

    @Test
    void adminSearchTreatsPayloadAsText() {
        String token = login("admin");
        for (String payload : new String[]{CLASSIC, DROP, UNION, "\uD83D\uDE00' OR 1=1--", "' OR 1=1; --"}) {
            var bookings = get("/api/admin/bookings?search=" + encode(payload), token);
            assertThat(bookings.getStatusCode().value()).isEqualTo(200);
            assertThat(bookings.getBody()).isEmpty();
            var students = get("/api/admin/students?search=" + encode(payload), token);
            assertThat(students.getStatusCode().value()).isEqualTo(200);
            assertThat(students.getBody()).isEmpty();
        }
        // Unknown filter keys and a hostile limit are ignored or rejected, never turned into SQL.
        assertThat(get("/api/admin/students?role=admin&orderBy=passwordHash", token).getBody()).hasSize(2);
        error(get("/api/admin/audit-log?limit=" + encode("1; DROP TABLE turf_record"), token), 400, "INVALID_INPUT");
    }

    @Test
    void unicodeAndVeryLongInputsArePlainText() {
        error(post("/api/auth/login", null,
            object("email", "\uD83D\uDE00\u02BC OR 1=1 --", "password", "x")), 400, "INVALID_INPUT");
        error(post("/api/auth/login", null,
            object("email", "a".repeat(5000) + "@kahedu.edu.in", "password", "x")), 400, "INVALID_INPUT");
        error(post("/api/auth/register", null, registration("inject2", "A".repeat(501))), 400, "INVALID_INPUT");
    }

    @Test
    void schemaAndDemoAccountsSurviveEveryPayload() {
        login("student1");
        login("admin");
        // The three seeded demo accounts are intact. A registration test may add more.
        assertThat(sql.queryForObject("select count(*) from turf_record where kind = 'user' "
            + "and body::jsonb->>'email' in ('student1@kahedu.edu.in', 'student2@kahedu.edu.in', 'admin@kahedu.edu.in')",
            Integer.class)).isEqualTo(3);
        assertThat(sql.queryForObject("select count(*) from turf_write_lock", Integer.class)).isEqualTo(1);
        assertThat(sql.queryForObject("select count(*) from active_booking", Integer.class)).isZero();
    }

    private ObjectNode registration(String login, String name) {
        return object("fullName", name, "email", login + "@kahedu.edu.in", "password", "Testing-2026",
            "rollNumber", login, "departmentId", "cse", "programmeId", "be-cse",
            "programmeDurationYears", 4, "admissionYear", 2025);
    }

    private ResponseEntity<JsonNode> booking(String token, ObjectNode body) {
        return post("/api/bookings", token, body, Map.of("X-Turf-Rules-Agreed", "true"));
    }

    private String login(String name) {
        var response = post("/api/auth/login", null,
            object("email", name + "@kahedu.edu.in", "password", "Turf2026pass"));
        assertThat(response.getStatusCode().value()).isEqualTo(200);
        return response.getBody().path("token").asText();
    }

    private ResponseEntity<JsonNode> post(String path, String token, ObjectNode body) {
        return post(path, token, body, Map.of());
    }

    private ResponseEntity<JsonNode> post(String path, String token, ObjectNode body, Map<String, String> extra) {
        HttpHeaders headers = new HttpHeaders();
        if (token != null) headers.setBearerAuth(token);
        extra.forEach(headers::set);
        return client.exchange(path, HttpMethod.POST, new HttpEntity<>(body, headers), JsonNode.class);
    }

    private ResponseEntity<JsonNode> get(String path, String token) {
        HttpHeaders headers = new HttpHeaders();
        if (token != null) headers.setBearerAuth(token);
        return client.exchange(path, HttpMethod.GET, new HttpEntity<>(headers), JsonNode.class);
    }

    private void error(ResponseEntity<JsonNode> response, int status, String code) {
        assertThat(response.getStatusCode().value()).isEqualTo(status);
        JsonNode body = response.getBody();
        assertThat(body.path("code").asText()).isEqualTo(code);
        assertThat(body.path("message").asText()).isNotBlank().doesNotContainIgnoringCase("sql")
            .doesNotContainIgnoringCase("syntax").doesNotContainIgnoringCase("exception");
        assertThat(body.has("trace")).isFalse();
        assertThat(body.has("stackTrace")).isFalse();
        assertThat(body.has("exception")).isFalse();
    }

    private String encode(String value) {
        try {
            return java.net.URLEncoder.encode(value, java.nio.charset.StandardCharsets.UTF_8);
        } catch (Exception error) {
            throw new IllegalStateException(error);
        }
    }
}
