package edu.kahe.turf;

import java.time.Clock;
import java.time.Instant;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Task 7: removes expired session rows on a schedule so the session store does
 * not grow forever. Revoked rows stay until their original expiry, so a revoked
 * token is refused by the revoked flag before it is ever deleted.
 */
@Component
class SessionMaintenance {
    private static final Logger log = LoggerFactory.getLogger(SessionMaintenance.class);
    private final Store store;
    private final Clock clock;

    SessionMaintenance(Store store, Clock clock) {
        this.store = store;
        this.clock = clock;
    }

    @Scheduled(fixedDelayString = "${turf.session-cleanup-ms:3600000}",
        initialDelayString = "${turf.session-cleanup-initial-ms:60000}")
    void sweep() {
        int removed = cleanup();
        if (removed > 0) log.info("Removed {} expired session(s).", removed);
    }

    /** Package-private so the test can run one sweep without waiting for the clock. */
    int cleanup() {
        return store.deleteExpiredSessions(Instant.now(clock));
    }
}
