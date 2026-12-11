package edu.kahe.turf;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import java.io.IOException;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/**
 * Boots the server in the prod profile and checks that it exposes only a minimal
 * health check and never returns stack traces or exception details.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {"turf.jwt-secret=prod-profile-test-secret-32-bytes-0123456789", "server.address=127.0.0.1"})
@ActiveProfiles("prod")
class ProdProfileTest {
    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) throws IOException {
        Path root = Path.of("target", "embedded-postgres-prod").toAbsolutePath();
        java.nio.file.Files.createDirectories(root);
        EmbeddedPostgres postgres = EmbeddedPostgres.builder().setOverrideWorkingDirectory(root.toFile()).start();
        registry.add("spring.datasource.url", () -> postgres.getJdbcUrl("postgres", "postgres"));
        registry.add("spring.datasource.username", () -> "postgres");
        registry.add("spring.datasource.password", () -> "");
    }

    @Autowired TestRestTemplate client;

    @Test
    void exposesOnlyTheHealthCheck() {
        var health = client.getForEntity("/actuator/health", JsonNode.class);
        assertThat(health.getStatusCode().value()).isEqualTo(200);
        assertThat(health.getBody().path("status").asText()).isEqualTo("UP");
        assertThat(health.getBody().has("details")).isFalse();
        assertThat(client.getForEntity("/actuator/env", JsonNode.class).getStatusCode().value()).isEqualTo(404);
        assertThat(client.getForEntity("/actuator/configprops", JsonNode.class).getStatusCode().value()).isEqualTo(404);
        assertThat(client.getForEntity("/actuator/heapdump", JsonNode.class).getStatusCode().value()).isEqualTo(404);
    }

    @Test
    void invalidBodyReturnsCodeAndMessageWithoutInternals() {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        var error = client.exchange("/api/auth/login", HttpMethod.POST,
            new HttpEntity<>("{\"email\":", headers), JsonNode.class);
        assertThat(error.getStatusCode().value()).isEqualTo(400);
        assertThat(error.getBody().path("code").asText()).isEqualTo("INVALID_INPUT");
        assertThat(error.getBody().has("trace")).isFalse();
        assertThat(error.getBody().has("exception")).isFalse();
        assertThat(error.getBody().has("stackTrace")).isFalse();
    }
}
