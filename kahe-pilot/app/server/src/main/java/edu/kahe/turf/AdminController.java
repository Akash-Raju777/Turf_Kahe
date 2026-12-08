package edu.kahe.turf;

import static edu.kahe.turf.Fields.*;
import static edu.kahe.turf.HttpSupport.empty;

import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin")
class AdminController {
    private final Store store;
    private final Schedule schedule;
    private final Bookings bookings;
    private final Activity activity;
    private final HttpSupport http;
    private final RequestLimits limits;

    AdminController(Store store, Schedule schedule, Bookings bookings, Activity activity, HttpSupport http, RequestLimits limits) {
        this.store = store;
        this.schedule = schedule;
        this.bookings = bookings;
        this.activity = activity;
        this.http = http;
        this.limits = limits;
    }

    @PostMapping("/turfs")
    ResponseEntity<ObjectNode> createTurf(@RequestBody ObjectNode input, HttpServletRequest request) {
        return created(http.write(request, "admin", actor -> schedule.saveTurf(actor, null, input)));
    }

    @PatchMapping("/turfs/{id}")
    ObjectNode updateTurf(@PathVariable String id, @RequestBody ObjectNode input, HttpServletRequest request) {
        return http.write(request, "admin", actor -> schedule.saveTurf(actor, id, input));
    }

    @DeleteMapping("/turfs/{id}")
    ResponseEntity<Void> deleteTurf(@PathVariable String id, HttpServletRequest request) {
        return http.write(request, "admin", actor -> {
            schedule.deleteTurf(actor, id);
            return empty();
        });
    }

    @PutMapping("/turfs/{id}/enabled")
    ObjectNode enableTurf(@PathVariable String id, @RequestBody ObjectNode input, HttpServletRequest request) {
        return http.write(request, "admin", actor -> {
            if (!input.path("enabled").isBoolean()) throw ApiError.invalid("Enabled must be a boolean.");
            return schedule.saveTurf(actor, id, object("enabled", input.path("enabled")));
        });
    }

    @PostMapping("/slots")
    ResponseEntity<ObjectNode> createSlot(@RequestBody ObjectNode input, HttpServletRequest request) {
        return created(http.write(request, "admin", actor -> schedule.saveSlot(actor, null, input)));
    }

    @PatchMapping("/slots/{id}")
    ObjectNode updateSlot(@PathVariable String id, @RequestBody ObjectNode input, HttpServletRequest request) {
        return http.write(request, "admin", actor -> schedule.saveSlot(actor, id, input));
    }

    @DeleteMapping("/slots/{id}")
    ResponseEntity<Void> deleteSlot(@PathVariable String id, HttpServletRequest request) {
        return http.write(request, "admin", actor -> {
            schedule.deleteSlot(actor, id);
            return empty();
        });
    }

    @GetMapping("/bookings")
    List<ObjectNode> allBookings(@RequestParam Map<String, String> filters, HttpServletRequest request) {
        return http.read(request, "admin", actor -> bookings.all().stream()
            .filter(row -> matches(row, filters, "date", "turfId", "studentId", "status"))
            .filter(row -> search(row, filters.get("search"), "studentName", "turfName", "id"))
            .toList());
    }

    @PostMapping("/bookings")
    ResponseEntity<ObjectNode> createBooking(@RequestBody ObjectNode input,
        @RequestHeader(name = "Idempotency-Key", required = false) String key, HttpServletRequest request) {
        return created(http.write(request, "admin", actor -> {
            limits.book(request.getRemoteAddr(), actor.path("id").asText());
            ObjectNode student = student(required(input, "studentId"));
            return bookings.create(actor, student, input, key, true);
        }));
    }

    @PostMapping("/bookings/{id}/cancel")
    ObjectNode cancel(@PathVariable String id, @RequestBody ObjectNode input, HttpServletRequest request) {
        return http.write(request, "admin", actor -> bookings.cancel(actor, id, reason(input), true));
    }

    @PostMapping("/bookings/{id}/move")
    ObjectNode move(@PathVariable String id, @RequestBody ObjectNode input, HttpServletRequest request) {
        return http.write(request, "admin", actor -> bookings.move(actor, id, input));
    }

    @GetMapping("/blocks")
    List<ObjectNode> blocks(HttpServletRequest request) {
        return http.read(request, "admin", actor -> store.list("block"));
    }

    @PostMapping("/blocks")
    ResponseEntity<ObjectNode> block(@RequestBody ObjectNode input, HttpServletRequest request) {
        return created(http.write(request, "admin", actor -> bookings.block(actor, input)));
    }

    @DeleteMapping("/blocks/{id}")
    ResponseEntity<Void> unblock(@PathVariable String id, HttpServletRequest request) {
        return http.write(request, "admin", actor -> {
            ObjectNode block = schedule.requiredRecord("block", id);
            store.remove("block", id);
            activity.audit(actor, "delete_block", "blocked_slot", id, block, null, null);
            return empty();
        });
    }

    @GetMapping("/settings")
    List<ObjectNode> settings(HttpServletRequest request) {
        return http.read(request, "admin", actor -> store.list("setting"));
    }

    @PutMapping("/settings/{key}")
    ObjectNode updateSetting(@PathVariable String key, @RequestBody ObjectNode input, HttpServletRequest request) {
        return http.write(request, "admin", actor -> schedule.updateSetting(actor, key, input));
    }

    @GetMapping("/students")
    List<ObjectNode> students(@RequestParam Map<String, String> filters, HttpServletRequest request) {
        return http.read(request, "admin", actor -> store.list("user").stream().filter(row -> is(row, "role", "student"))
            .filter(row -> matches(row, filters, "departmentId"))
            .filter(row -> !filters.containsKey("blocked") || row.path("blocked").asBoolean() == Boolean.parseBoolean(filters.get("blocked")))
            .filter(row -> !Boolean.parseBoolean(filters.get("needsVerification")) || !row.path("rollNumberVerified").asBoolean())
            .filter(row -> search(row, filters.get("search"), "name", "email", "studentId", "rollNumber", "department", "programmeName"))
            .map(Accounts::view).toList());
    }

    @PostMapping("/students/{id}/block")
    ObjectNode blockStudent(@PathVariable String id, @RequestBody ObjectNode input, HttpServletRequest request) {
        return http.write(request, "admin", actor -> {
            String reason = reason(input);
            String end = input.hasNonNull("until") ? date(required(input, "until")).toString() : null;
            ObjectNode before = student(id);
            ObjectNode after = before.deepCopy().put("blocked", true).put("blockReason", reason).put("accountStatus", "blocked");
            if (end == null) after.remove("blockUntil");
            else after.put("blockUntil", end);
            saveStudent(actor, "block_student", before, after, reason);
            activity.notify(id, "suspension_started", "Booking paused", reason + (end == null ? "" : " Until " + end), null);
            return Accounts.view(after);
        });
    }

    @PostMapping("/students/{id}/unblock")
    ObjectNode unblockStudent(@PathVariable String id, HttpServletRequest request) {
        return http.write(request, "admin", actor -> {
            ObjectNode before = student(id);
            ObjectNode after = before.deepCopy().put("blocked", false).put("accountStatus",
                before.path("emailVerified").asBoolean() ? "active" : "pending_verification");
            after.remove(List.of("blockReason", "blockUntil"));
            saveStudent(actor, "unblock_student", before, after, null);
            activity.notify(id, "suspension_ended", "Booking access restored", "You can book turfs again.", null);
            return Accounts.view(after);
        });
    }

    @GetMapping("/students/{id}/history")
    ObjectNode history(@PathVariable String id, HttpServletRequest request) {
        return http.read(request, "admin", actor -> {
            student(id);
            ObjectNode output = object();
            var rows = output.putArray("bookings");
            bookings.all().stream().filter(row -> is(row, "studentId", id)).forEach(rows::add);
            return output;
        });
    }

    @PostMapping("/students/{id}/verify")
    ObjectNode verify(@PathVariable String id, @RequestBody ObjectNode input, HttpServletRequest request) {
        return http.write(request, "admin", actor -> {
            String note = required(input, "note");
            ObjectNode before = student(id);
            ObjectNode after = before.deepCopy().put("rollNumberVerified", true).put("verifiedAt", activity.now());
            after.set("verifiedBy", actor.path("id"));
            after.remove("verificationNote");
            saveStudent(actor, "verify_student", before, after, note);
            activity.notify(id, "profile_verified", "Student details verified", "The sports office verified your roll number.", null);
            return Accounts.view(after);
        });
    }

    @PutMapping("/students/{id}/academic-record")
    ObjectNode academic(@PathVariable String id, @RequestBody ObjectNode input, HttpServletRequest request) {
        return http.write(request, "admin", actor -> {
            int year = integer(input, "year", 1, 10);
            int semester = integer(input, "semester", 1, 20);
            String reason = reason(input);
            ObjectNode before = student(id);
            ObjectNode after = before.deepCopy().put("currentYear", year).put("year", year).put("currentSemester", semester)
                .put("academicSource", "self_reported").put("academicUpdatedAt", activity.now());
            return saveStudent(actor, "correct_academic_record", before, after, reason);
        });
    }

    @PostMapping("/students/{id}/flag")
    ObjectNode flag(@PathVariable String id, @RequestBody ObjectNode input, HttpServletRequest request) {
        return http.write(request, "admin", actor -> {
            String reason = reason(input);
            ObjectNode before = student(id);
            ObjectNode after = before.deepCopy().put("rollNumberVerified", false).put("verificationNote", reason);
            return saveStudent(actor, "flag_roll_number", before, after, reason);
        });
    }

    @GetMapping("/audit-log")
    List<ObjectNode> audit(@RequestParam(required = false) Integer limit, HttpServletRequest request) {
        return http.read(request, "admin", actor -> HttpSupport.limited(activity.recent("audit"), limit));
    }

    private ObjectNode student(String id) {
        ObjectNode student = schedule.requiredRecord("user", id);
        if (!is(student, "role", "student")) throw ApiError.missing("Student not found.");
        return student;
    }

    private ObjectNode saveStudent(ObjectNode actor, String action, ObjectNode before, ObjectNode after, String reason) {
        String id = before.path("id").asText();
        store.put("user", id, after);
        ObjectNode view = Accounts.view(after);
        activity.audit(actor, action, "user", id, Accounts.view(before), view, reason);
        return view;
    }

    private boolean matches(ObjectNode row, Map<String, String> filters, String... fields) {
        for (String field : fields) {
            if (filters.containsKey(field) && !is(row, field, filters.get(field))) return false;
        }
        return true;
    }

    private boolean search(ObjectNode row, String query, String... fields) {
        if (query == null || query.isBlank()) return true;
        String needle = query.strip().toLowerCase(Locale.ROOT);
        for (String field : fields) {
            if (row.path(field).asText().toLowerCase(Locale.ROOT).contains(needle)) return true;
        }
        return false;
    }

    private ResponseEntity<ObjectNode> created(ObjectNode result) {
        return ResponseEntity.status(201).body(result);
    }
}
