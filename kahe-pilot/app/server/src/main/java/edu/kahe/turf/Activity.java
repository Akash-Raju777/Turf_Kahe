package edu.kahe.turf;

import static edu.kahe.turf.Fields.*;

import com.fasterxml.jackson.databind.node.ObjectNode;
import java.time.Clock;
import java.util.Comparator;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
class Activity {
    private final Store store;
    private final Clock clock;

    Activity(Store store, Clock clock) {
        this.store = store;
        this.clock = clock;
    }

    String now() {
        return clock.instant().toString();
    }

    void audit(ObjectNode actor, String action, String entity, String entityId, ObjectNode before, ObjectNode after, String reason) {
        String id = id();
        store.put("audit", id, object("id", id, "adminId", actor.path("id"), "adminName", actor.path("name"),
            "action", action, "entityType", entity, "entityId", entityId,
            "oldValue", before == null ? null : before.toString(), "newValue", after == null ? null : after.toString(),
            "reason", reason, "createdAt", now()));
    }

    void notify(String userId, String type, String title, String body, String bookingId) {
        String id = id();
        store.put("notification", id, object("id", id, "userId", userId, "type", type, "title", title,
            "body", body, "bookingId", bookingId, "read", false, "createdAt", now()));
    }

    List<ObjectNode> recent(String kind) {
        return store.list(kind).stream().sorted(Comparator.comparing((ObjectNode record) ->
            java.time.Instant.parse(record.path("createdAt").asText())).reversed()).toList();
    }
}
