package edu.kahe.turf;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.function.Supplier;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.support.TransactionTemplate;

@Repository
class Store {
    private final JdbcTemplate sql;
    private final TransactionTemplate transaction;
    private final ObjectMapper json;

    Store(JdbcTemplate sql, TransactionTemplate transaction, ObjectMapper json) {
        this.sql = sql;
        this.transaction = transaction;
        this.json = json;
    }

    // Serialize compound updates across server instances, including schedule and block changes.
    <T> T write(Supplier<T> action) {
        return transaction.execute(status -> {
            sql.queryForObject("select id from turf_write_lock where id = 1 for update", Integer.class);
            return action.get();
        });
    }

    ObjectNode find(String kind, String id) {
        return sql.query("select body from turf_record where kind = ? and id = ?",
            (row, index) -> parse(row.getString(1)), kind, id).stream().findFirst().orElse(null);
    }

    List<ObjectNode> list(String kind) {
        return sql.query("select body from turf_record where kind = ? order by id",
            (row, index) -> parse(row.getString(1)), kind);
    }

    void put(String kind, String id, ObjectNode value) {
        String body = value.toString();
        if (sql.update("update turf_record set body = ? where kind = ? and id = ?", body, kind, id) == 0) {
            sql.update("insert into turf_record (kind, id, body) values (?, ?, ?)", kind, id, body);
        }
    }

    void remove(String kind, String id) {
        sql.update("delete from turf_record where kind = ? and id = ?", kind, id);
    }

    long nextBookingNumber() {
        return sql.queryForObject("select nextval('booking_number')", Long.class);
    }

    /** One user's session rows, oldest login number first. Used by the limit and logout-all. */
    List<ObjectNode> sessionsFor(String userId) {
        return sql.query("select body from turf_record where kind = 'session' and body::jsonb ->> 'userId' = ?"
                + " order by coalesce((body::jsonb ->> 'sequence')::bigint, 0), id",
            (row, index) -> parse(row.getString(1)), userId);
    }

    long nextSessionNumber() {
        return sql.queryForObject("select nextval('session_number')", Long.class);
    }

    /**
     * Deletes session rows whose stored expiry has passed. The CASE guard keeps a
     * hand-edited or legacy row with an unreadable timestamp from failing the sweep.
     * The caller runs this on a schedule; a delete is atomic on its own.
     */
    int deleteExpiredSessions(Instant now) {
        return sql.update("delete from turf_record where kind = 'session' and case"
                + " when body::jsonb ->> 'expiresAt' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T'"
                + " then (body::jsonb ->> 'expiresAt')::timestamptz <= ? end",
            Timestamp.from(now));
    }

    void claim(ObjectNode booking) {
        String id = booking.path("id").asText();
        String student = booking.path("studentId").asText();
        LocalDate date = LocalDate.parse(booking.path("date").asText());
        try {
            sql.update("insert into active_booking values (?, ?, ?, ?, ?)", id, student, date,
                booking.path("turfId").asText(), booking.path("slotId").asText());
        } catch (DuplicateKeyException error) {
            throw ApiError.conflict("BOOKING_CONFLICT", "The slot or your daily booking is already taken.");
        }
    }

    void release(String id) {
        sql.update("delete from active_booking where booking_id = ?", id);
    }

    private ObjectNode parse(String body) {
        try {
            return (ObjectNode) json.readTree(body);
        } catch (JsonProcessingException error) {
            throw new IllegalStateException("Invalid stored record", error);
        }
    }
}
