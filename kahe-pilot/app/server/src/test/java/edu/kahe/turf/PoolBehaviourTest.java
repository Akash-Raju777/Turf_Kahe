package edu.kahe.turf;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.zaxxer.hikari.HikariDataSource;
import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import javax.sql.DataSource;

/**
 * Checks the HikariCP settings, 100 concurrent reads through the pool, and that
 * the pool recovers after the database restarts.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {"turf.demo=true", "turf.jwt-secret=pool-test-secret-32-bytes-0123456789",
        "server.address=127.0.0.1", "turf.pool.log-interval-ms=1000"})
class PoolBehaviourTest {
    private static final int DB_PORT = 55439;
    private static final Path DATA = Path.of("target", "embedded-postgres-pool").toAbsolutePath();
    private static EmbeddedPostgres postgres;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) throws IOException {
        Files.createDirectories(DATA.getParent());
        try {
            startDatabase();
        } catch (IOException error) {
            throw new IllegalStateException(error);
        }
        registry.add("spring.datasource.url", () -> "jdbc:postgresql://127.0.0.1:" + DB_PORT + "/postgres");
        registry.add("spring.datasource.username", () -> "postgres");
        registry.add("spring.datasource.password", () -> "");
    }

    /** Start before the context, because the context opens the pool at once. */
    static void startDatabase() throws IOException {
        postgres = EmbeddedPostgres.builder()
            .setPort(DB_PORT)
            .setDataDirectory(DATA)
            .setCleanDataDirectory(false)
            .start();
    }

    @Autowired DataSource dataSource;
    @Autowired TestRestTemplate client;

    @Test
    void poolUsesTheConfiguredSettings() {
        HikariDataSource hikari = (HikariDataSource) dataSource;
        assertThat(hikari.getPoolName()).isEqualTo("kahe-turf-pool");
        assertThat(hikari.getMaximumPoolSize()).isEqualTo(40);
        assertThat(hikari.getMinimumIdle()).isEqualTo(10);
        assertThat(hikari.getConnectionTimeout()).isEqualTo(30_000);
        assertThat(hikari.getIdleTimeout()).isEqualTo(600_000);
        assertThat(hikari.getMaxLifetime()).isEqualTo(1_800_000);
        assertThat(hikari.getLeakDetectionThreshold()).isEqualTo(60_000);
    }

    @Test
    void oneHundredConcurrentReadsUseThePoolAndReturnEveryConnection() throws Exception {
        List<CompletableFuture<ResponseEntity<JsonNode>>> pending;
        try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
            pending = java.util.stream.IntStream.range(0, 100)
                .mapToObj(index -> CompletableFuture.supplyAsync(
                    () -> client.getForEntity("/api/turfs", JsonNode.class), pool))
                .toList();
            CompletableFuture.allOf(pending.toArray(CompletableFuture[]::new)).get(60, java.util.concurrent.TimeUnit.SECONDS);
        }
        assertThat(pending).allSatisfy(call -> assertThat(call.join().getStatusCode().value()).isEqualTo(200));
        HikariDataSource hikari = (HikariDataSource) dataSource;
        assertThat(hikari.getHikariPoolMXBean().getTotalConnections()).isLessThanOrEqualTo(40);
        assertThat(awaitIdleConnections(hikari)).isTrue();
    }

    @Test
    void poolRecoversAfterTheDatabaseRestarts() throws Exception {
        assertThat(client.getForEntity("/api/turfs", JsonNode.class).getStatusCode().value()).isEqualTo(200);
        postgres.close();
        startDatabase();
        assertThat(awaitHealthyRead()).isTrue();
        assertThat(client.getForEntity("/api/turfs", JsonNode.class).getStatusCode().value()).isEqualTo(200);
    }

    private boolean awaitIdleConnections(HikariDataSource hikari) throws InterruptedException {
        Instant deadline = Instant.now().plus(Duration.ofSeconds(10));
        while (Instant.now().isBefore(deadline)) {
            if (hikari.getHikariPoolMXBean().getActiveConnections() == 0) return true;
            Thread.sleep(100);
        }
        return false;
    }

    private boolean awaitHealthyRead() throws InterruptedException {
        Instant deadline = Instant.now().plus(Duration.ofSeconds(40));
        while (Instant.now().isBefore(deadline)) {
            try {
                if (client.getForEntity("/api/turfs", JsonNode.class).getStatusCode().value() == 200) return true;
            } catch (RuntimeException retry) {
                // The first reads after a restart may fail while the pool replaces dead connections.
            }
            Thread.sleep(500);
        }
        return false;
    }
}
