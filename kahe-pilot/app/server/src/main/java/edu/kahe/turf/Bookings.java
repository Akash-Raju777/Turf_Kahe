package edu.kahe.turf;

import static edu.kahe.turf.Fields.*;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import org.springframework.stereotype.Service;

@Service
class Bookings {
    private static final ZoneId KOLKATA = ZoneId.of("Asia/Kolkata");
    private final Store store;
    private final Schedule schedule;
    private final Activity activity;
    private final Clock clock;

    Bookings(Store store, Schedule schedule, Activity activity, Clock clock) {
        this.store = store;
        this.schedule = schedule;
        this.activity = activity;
        this.clock = clock;
    }

    List<ObjectNode> all() {
        return store.list("booking").stream().sorted(Comparator.comparing((ObjectNode row) ->
            row.path("date").asText()).thenComparing(row -> row.path("slotStart").asText())).toList();
    }

    ObjectNode create(ObjectNode actor, ObjectNode student, ObjectNode input, String key, boolean admin) {
        String studentId = student.path("id").asText();
        String actorId = actor.path("id").asText();
        String requestKey = idempotencyKey(key, actorId, admin);
        String reason = admin ? Fields.reason(input) : null;
        ObjectNode request = object("studentId", studentId, "turfId", required(input, "turfId"),
            "date", required(input, "date"), "slotId", required(input, "slotId"), "sport", required(input, "sport"),
            "reason", reason);
        if (requestKey != null) {
            ObjectNode prior = store.find("booking_request", requestKey);
            if (prior != null) {
                if (!prior.path("request").equals(request)) {
                    throw ApiError.conflict("IDEMPOTENCY_KEY_REUSED", "Use a new Idempotency-Key for a different booking.");
                }
                return (ObjectNode) prior.path("booking");
            }
        }
        ObjectNode booking = destination(request, student, null);
        int year = date(request.path("date").asText()).getYear();
        String id = "BK-%d-%06d".formatted(year, store.nextBookingNumber());
        booking.put("id", id).put("status", "confirmed").put("createdAt", activity.now());
        store.claim(booking);
        store.put("booking", id, booking);
        if (requestKey != null) store.put("booking_request", requestKey, object("request", request, "booking", booking));
        activity.audit(actor, admin ? "admin_create_booking" : "create_booking", "booking", id, null, booking, reason);
        notifyBooking(booking, "booking_confirmed", "Booking confirmed", reason);
        return booking;
    }

    ObjectNode move(ObjectNode actor, String id, ObjectNode input) {
        String reason = reason(input);
        ObjectNode before = active(id);
        ObjectNode student = schedule.requiredRecord("user", before.path("studentId").asText());
        ObjectNode request = object("turfId", required(input, "newTurfId"), "date", required(input, "newDate"),
            "slotId", required(input, "newSlotId"),
            "sport", input.hasNonNull("newSport") ? required(input, "newSport") : before.path("sport").asText());
        ObjectNode booking = before.deepCopy().setAll(destination(request, student, id));
        store.release(id);
        store.claim(booking);
        store.put("booking", id, booking);
        activity.audit(actor, "admin_move_booking", "booking", id, before, booking, reason);
        notifyBooking(booking, "booking_moved", "Booking moved", reason);
        return booking;
    }

    ObjectNode cancel(ObjectNode actor, String id, String reason, boolean admin) {
        ObjectNode booking = schedule.requiredRecord("booking", id);
        if (!admin && !is(booking, "studentId", actor.path("id").asText())) throw ApiError.missing("Booking not found.");
        requireActive(booking);
        return cancelRecord(actor, booking, reason, admin, false);
    }

    ObjectNode block(ObjectNode actor, ObjectNode input) {
        String turfId = required(input, "turfId");
        schedule.requiredRecord("turf", turfId);
        String day = input.hasNonNull("date") ? date(required(input, "date")).toString() : null;
        String slotId = input.hasNonNull("slotId") ? required(input, "slotId") : null;
        String reason = reason(input);
        if (slotId != null && (day == null || !is(schedule.requiredRecord("slot", slotId), "turfId", turfId))) {
            throw ApiError.invalid("A slot block must include its turf and date.");
        }
        String id = id();
        ObjectNode block = object("id", id, "turfId", turfId, "date", day, "slotId", slotId,
            "reason", reason, "blockedBy", actor.path("id"), "blockedAt", activity.now());
        List<ObjectNode> affected = all().stream().filter(booking -> is(booking, "status", "confirmed") && matches(block, booking)).toList();
        List<String> affectedIds = affected.stream().map(booking -> booking.path("id").asText()).toList();
        if (!affected.isEmpty() && !confirmed(input.path("confirmedBookingIds"), affectedIds)) {
            throw new BlockConfirmation(affectedIds);
        }
        store.put("block", id, block);
        activity.audit(actor, "create_block", "blocked_slot", id, null, block, reason);
        for (ObjectNode booking : affected) cancelRecord(actor, booking, reason, true, true);
        return block;
    }

    private ObjectNode destination(ObjectNode request, ObjectNode student, String exclude) {
        if (!is(student, "role", "student")) throw ApiError.invalid("Choose a student.");
        if (!student.path("emailVerified").asBoolean()) throw new ApiError(403, "EMAIL_UNVERIFIED", "The student must verify their college email.");
        if (student.path("blocked").asBoolean()) throw new ApiError(403, "STUDENT_BLOCKED",
            student.hasNonNull("blockUntil") ? "Booking is paused until " + student.path("blockUntil").asText() + "." : "Booking is paused. Contact the sports office.");
        String turfId = request.path("turfId").asText();
        String slotId = request.path("slotId").asText();
        String sport = request.path("sport").asText();
        LocalDate date = date(request.path("date").asText());
        ObjectNode turf = schedule.requiredRecord("turf", turfId);
        ObjectNode slot = schedule.requiredRecord("slot", slotId);
        int weekday = date.getDayOfWeek().getValue() % 7;
        boolean open = false;
        for (JsonNode day : turf.path("openDays")) if (day.asInt() == weekday) open = true;
        if (!turf.path("enabled").asBoolean() || !open) throw ApiError.conflict("TURF_CLOSED", "This turf is closed on that day.");
        if (!is(slot, "turfId", turfId) || slot.path("weekday").asInt() != weekday || !slot.path("enabled").asBoolean()) {
            throw ApiError.conflict("SLOT_UNAVAILABLE", "This slot is not available on that date.");
        }
        boolean offered = false;
        for (JsonNode value : turf.path("sports")) if (sport.equals(value.asText())) offered = true;
        if (!offered) throw ApiError.invalidField("sport", "Choose a sport offered at this turf.");

        ZonedDateTime now = clock.instant().atZone(KOLKATA);
        ZonedDateTime start = date.atTime(Schedule.time(slot.path("startTime").asText())).atZone(KOLKATA);
        ObjectNode settings = schedule.settings();
        if (now.isAfter(start)) throw ApiError.conflict("PAST_SLOT", "Past slots cannot be booked.");
        int window = settings.path("bookingWindowDays").asInt();
        if (date.isBefore(now.toLocalDate()) || date.isAfter(now.toLocalDate().plusDays(window))) {
            throw ApiError.conflict("OUTSIDE_BOOKING_WINDOW", "You can book up to " + window + " days ahead.");
        }
        if (now.isAfter(start.minusMinutes(settings.path("bookingClosesMinutesBeforeStart").asInt()))) {
            throw ApiError.conflict("BOOKING_CLOSED", "Booking closed for this slot. Pick another time.");
        }
        for (ObjectNode block : store.list("block")) {
            if (matches(block, request)) throw ApiError.conflict("SLOT_BLOCKED", block.path("reason").asText());
        }
        String studentId = student.path("id").asText();
        for (ObjectNode booking : all()) {
            if (!is(booking, "status", "confirmed") || is(booking, "id", exclude) || !is(booking, "date", date.toString())) continue;
            if (is(booking, "studentId", studentId)) throw ApiError.conflict("DAILY_LIMIT", "You already have a booking today. Cancel it first to pick a different slot.");
            if (is(booking, "turfId", turfId) && is(booking, "slotId", slotId)) throw ApiError.conflict("SLOT_TAKEN", "Someone just booked this slot. Please choose another.");
        }
        return object("turfId", turfId, "turfName", turf.path("name"), "date", date.toString(),
            "sport", sport, "slotId", slotId, "slotStart", slot.path("startTime"), "slotEnd", slot.path("endTime"),
            "studentId", studentId, "studentName", student.path("name"), "studentEmail", student.path("email"));
    }

    private ObjectNode active(String id) {
        ObjectNode booking = schedule.requiredRecord("booking", id);
        requireActive(booking);
        return booking;
    }

    private void requireActive(ObjectNode booking) {
        if (!is(booking, "status", "confirmed")) throw ApiError.conflict("BOOKING_INACTIVE", "This booking is no longer active.");
    }

    private ObjectNode cancelRecord(ObjectNode actor, ObjectNode before, String reason, boolean admin, boolean blocked) {
        String id = before.path("id").asText();
        ObjectNode booking = before.deepCopy().put("status", admin ? "cancelled_by_admin" : "cancelled")
            .put("cancelledAt", activity.now()).put("cancelledBy", admin ? actor.path("id").asText() : "student")
            .put("cancelReason", reason);
        store.release(id);
        store.put("booking", id, booking);
        activity.audit(actor, admin ? "admin_cancel_booking" : "cancel_booking", "booking", id, before, booking, reason);
        notifyBooking(booking, blocked ? "slot_blocked" : "booking_cancelled", "Booking cancelled", reason);
        return booking;
    }

    private void notifyBooking(ObjectNode booking, String type, String title, String reason) {
        String id = booking.path("id").asText();
        String body = "%s — %s, %s, %s–%s".formatted(id, booking.path("turfName").asText(),
            booking.path("date").asText(), booking.path("slotStart").asText(), booking.path("slotEnd").asText());
        activity.notify(booking.path("studentId").asText(), type, title, reason == null ? body : body + ". Reason: " + reason, id);
    }

    private boolean matches(ObjectNode block, ObjectNode target) {
        return is(block, "turfId", target.path("turfId").asText())
            && (!block.hasNonNull("date") || is(block, "date", target.path("date").asText()))
            && (!block.hasNonNull("slotId") || is(block, "slotId", target.path("slotId").asText()));
    }

    private boolean confirmed(JsonNode supplied, List<String> required) {
        if (!supplied.isArray() || supplied.size() != required.size()) return false;
        java.util.Set<String> actual = new java.util.HashSet<>();
        supplied.forEach(value -> actual.add(value.asText()));
        return actual.equals(java.util.Set.copyOf(required));
    }

    private String idempotencyKey(String key, String actor, boolean admin) {
        if (key == null) return null;
        if (!key.matches("[!-~]{1,120}")) throw ApiError.invalid("Idempotency-Key must be 1–120 printable ASCII characters.");
        return actor + (admin ? ":admin:" : ":student:") + key;
    }

    static final class BlockConfirmation extends RuntimeException {
        final List<String> affected;
        BlockConfirmation(List<String> affected) { this.affected = affected; }
    }
}
