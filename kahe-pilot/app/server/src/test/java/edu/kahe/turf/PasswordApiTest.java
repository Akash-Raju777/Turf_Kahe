package edu.kahe.turf;

import static edu.kahe.turf.Fields.object;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import java.io.IOException;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/**
 * Checks the BCrypt path end to end: the database holds a $2a$12$ hash, the API
 * never returns a hash, a wrong password and an unknown email give one answer,
 * and the password policy rejects weak choices.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {"turf.demo=true", "turf.demo-password=Turf2026pass",
        "turf.jwt-secret=password-api-test-secret-32-bytes-0123456789", "server.address=127.0.0.1"})
class PasswordApiTest {
    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) throws IOException {
        Path root = Path.of("target", "embedded-postgres-password").toAbsolutePath();
        java.nio.file.Files.createDirectories(root);
        EmbeddedPostgres postgres = EmbeddedPostgres.builder().setOverrideWorkingDirectory(root.toFile()).start();
        registry.add("spring.datasource.url", () -> postgres.getJdbcUrl("postgres", "postgres"));
        registry.add("spring.datasource.username", () -> "postgres");
        registry.add("spring.datasource.password", () -> "");
    }

    @Autowired TestRestTemplate client;
    @Autowired JdbcTemplate sql;

    @Test
    void registrationStoresABcryptHashAndThePasswordIsNotInTheDatabase() {
        var created = register("pw.new@kahedu.edu.in", "Ravi Kumar", "Campus-Turf-2026");
        assertThat(created.getStatusCode().value()).isEqualTo(201);
        assertThat(created.getBody().toString()).doesNotContain("$2a$").doesNotContain("passwordHash");
        assertThat(created.getBody().path("token").asText()).isNotBlank();

        String stored = sql.queryForObject(
            "select body::jsonb ->> 'passwordHash' from turf_record where kind = 'user' and body::jsonb ->> 'email' = ?",
            String.class, "pw.new@kahedu.edu.in");
        assertThat(stored).startsWith("$2a$12$").hasSize(60);
        assertThat(stored).doesNotContain("Campus-Turf-2026");

        // The stored password still signs in.
        assertThat(login("pw.new@kahedu.edu.in", "Campus-Turf-2026").getStatusCode().value()).isEqualTo(200);
    }

    @Test
    void wrongPasswordAndUnknownEmailGiveTheSameAnswer() {
        var wrong = login("student1@kahedu.edu.in", "Wrong-Pass-2026");
        var unknown = login("nobody@kahedu.edu.in", "Wrong-Pass-2026");
        assertThat(wrong.getStatusCode().value()).isEqualTo(401);
        assertThat(unknown.getStatusCode().value()).isEqualTo(401);
        assertThat(wrong.getBody().path("code").asText()).isEqualTo("INVALID_CREDENTIALS");
        assertThat(wrong.getBody()).isEqualTo(unknown.getBody());
    }

    @Test
    void theSeededDemoAccountSignsInWithTheConfiguredDemoPassword() {
        assertThat(login("student1@kahedu.edu.in", "Turf2026pass").getStatusCode().value()).isEqualTo(200);
        assertThat(login("admin@kahedu.edu.in", "Turf2026pass").getStatusCode().value()).isEqualTo(200);
    }

    @Test
    void noResponseCarriesAHash() {
        String token = login("student1@kahedu.edu.in", "Turf2026pass").getBody().path("token").asText();
        assertThat(get("/api/auth/profile", token).getBody().toString()).doesNotContain("$2a$").doesNotContain("passwordHash");
        assertThat(get("/api/auth/current-user", token).getBody().toString()).doesNotContain("$2a$");
        String admin = login("admin@kahedu.edu.in", "Turf2026pass").getBody().path("token").asText();
        assertThat(get("/api/admin/students", admin).getBody().toString()).doesNotContain("$2a$").doesNotContain("passwordHash");
        assertThat(get("/api/auth/session", token).getBody().toString()).doesNotContain("$2a$");
    }

    @Test
    void policyRejectsWeakPasswords() {
        assertThat(register("weak1@kahedu.edu.in", "Weak One", "Short1").getStatusCode().value()).isEqualTo(400);
        assertThat(register("weak2@kahedu.edu.in", "Weak Two", "onlylettershere").getStatusCode().value()).isEqualTo(400);
        assertThat(register("weak3@kahedu.edu.in", "Weak Three", "123456789012").getStatusCode().value()).isEqualTo(400);
        assertThat(register("weak4@kahedu.edu.in", "Weak Four", "password1234").getStatusCode().value()).isEqualTo(400);
        assertThat(register("karthik@kahedu.edu.in", "Weak Five", "Karthik-2026").getStatusCode().value()).isEqualTo(400);
        assertThat(register("weak6@kahedu.edu.in", "Weak Six", "weak6-2026-pass").getStatusCode().value()).isEqualTo(400);
        assertThat(register("strong@kahedu.edu.in", "Strong Seven", "Turf-Campus-2026").getStatusCode().value()).isEqualTo(201);
    }

    @Test
    void theDatabaseRejectsAnOverlongStoredHash() {
        String body = "{\"id\":\"bad\",\"email\":\"bad@kahedu.edu.in\",\"passwordHash\":\"$2a$12$" + "a".repeat(95) + "\"}";
        assertThatThrownBy(() -> sql.update("insert into turf_record (kind, id, body) values ('user', 'bad', ?)", body))
            .isInstanceOf(DataIntegrityViolationException.class);
    }

    private ResponseEntity<JsonNode> register(String email, String name, String password) {
        ObjectNode body = object("fullName", name, "email", email, "password", password,
            "rollNumber", "ROLL" + Math.abs(email.hashCode()), "departmentId", "cse", "programmeId", "be-cse",
            "programmeDurationYears", 4, "admissionYear", 2025);
        return post("/api/auth/register", null, body);
    }

    private ResponseEntity<JsonNode> login(String email, String password) {
        return post("/api/auth/login", null, object("email", email, "password", password));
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
