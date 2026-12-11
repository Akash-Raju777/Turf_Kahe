package edu.kahe.turf;

import com.zaxxer.hikari.HikariDataSource;
import com.zaxxer.hikari.HikariPoolMXBean;
import javax.sql.DataSource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Writes one pool statistics line to the log on a fixed interval: how many
 * connections exist, how many are in use, how many are idle, and how many
 * requests wait for one. No user data, no credentials and no URL are logged.
 * HikariCP itself logs a WARN with a stack trace when a connection is held
 * longer than leak-detection-threshold.
 */
@Component
class PoolMonitor {
    private static final Logger log = LoggerFactory.getLogger(PoolMonitor.class);

    private final DataSource dataSource;

    PoolMonitor(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    @Scheduled(fixedDelayString = "${turf.pool.log-interval-ms:300000}",
        initialDelayString = "${turf.pool.log-interval-ms:300000}")
    void logStats() {
        if (!(dataSource instanceof HikariDataSource hikari)) return;
        HikariPoolMXBean pool = hikari.getHikariPoolMXBean();
        if (pool == null) return;
        log.info("DB pool {}: total={} active={} idle={} waiting={}",
            hikari.getPoolName(), pool.getTotalConnections(), pool.getActiveConnections(),
            pool.getIdleConnections(), pool.getThreadsAwaitingConnection());
    }
}
