package edu.kahe.turf;

import static edu.kahe.turf.Fields.*;
import static edu.kahe.turf.HttpSupport.empty;

import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.validation.annotation.Validated;

@RestController
@RequestMapping("/api/admin")
@Validated
class AdminController {
    private final Store store;
    private final Schedule schedule;
    private final Bookings bookings;
    private final Activity activity;
    private final HttpSupport http;
    private final RequestLimits limits;
    private final Accounts accounts;

    AdminController(Store store, Schedule schedule, Bookings bookings, Activity activity, HttpSupport http,
        RequestLimits limits, Accounts accounts) {
        this.store = store;
        this.schedule = schedule;
        this.bookings = bookings;
        this.activity = activity;
        this.http = http;
        this.limits = limits;
        this.accounts = accounts;
    }

    @PostMapping("/turfs")
    ResponseEntity<ObjectNode> createTurf(@NotNull(message = "Enter the request details.") @Valid @RequestBody Requests.Turf input, HttpServletRequest request) {
        return created(http.write(request, "admin", actor -> schedule.saveTurf(actor, null, input.body())));
    }

    @PatchMapping("/turfs/{id}")
    ObjectNode updateTurf(@PathVariable @NotBlank(message = "That record ID is not valid.") @Size(max = 80, message = "That record ID is not valid.")
        @Pattern(regexp = Requests.ID, message = "That record ID is not valid.") String id,
        @NotNull(message = "Enter the request details.") @Valid @RequestBody Requests.Turf input, HttpServletRequest request) {
        return http.write(request, "admin", actor -> schedule.saveTurf(actor, id, input.body()));
    }

    @DeleteMapping("/turfs/{id}")
    ResponseEntity<Void> deleteTurf(@PathVariable @NotBlank(message = "That record ID is not valid.") @Size(max = 80, message = "That record ID is not valid.")
        @Pattern(regexp = Requests.ID, message = "That record ID is not valid.") String id, HttpServletRequest request) {
        return http.write(request, "admin", actor -> {
            schedule.deleteTurf(actor, id);
            return empty();
        });
    }

    @PutMapping("/turfs/{id}/enabled")
    ObjectNode enableTurf(@PathVariable @NotBlank(message = "That record ID is not valid.") @Size(max = 80, message = "That record ID is not valid.")
        @Pattern(regexp = Requests.ID, message = "That record ID is not valid.") String id,
        @NotNull(message = "Enter the request details.") @Valid @RequestBody Requests.Enabled input, HttpServletRequest request) {
        return http.write(request, "admin", actor -> schedule.saveTurf(actor, id, input.body()));
    }

    @PostMapping("/slots")
    ResponseEntity<ObjectNode> createSlot(@NotNull(message = "Enter the request details.") @Valid @RequestBody Requests.Slot input, HttpServletRequest request) {
        return created(http.write(request, "admin", actor -> schedule.saveSlot(actor, null, input.body())));
    }

    @PatchMapping("/slots/{id}")
    ObjectNode updateSlot(@PathVariable @NotBlank(message = "That record ID is not valid.") @Size(max = 80, message = "That record ID is not valid.")
        @Pattern(regexp = Requests.ID, message = "That record ID is not valid.") String id,
        @NotNull(message = "Enter the request details.") @Valid @RequestBody Requests.Slot input, HttpServletRequest request) {
        return http.write(request, "admin", actor -> schedule.saveSlot(actor, id, input.body()));
    }

    @DeleteMapping("/slots/{id}")
    ResponseEntity<Void> deleteSlot(@PathVariable @NotBlank(message = "That record ID is not valid.") @Size(max = 80, message = "That record ID is not valid.")
        @Pattern(regexp = Requests.ID, message = "That record ID is not valid.") String id, HttpServletRequest request) {
        return http.write(request, "admin", actor -> {
            schedule.deleteSlot(actor, id);
            return empty();
        });
    }

    @GetMapping("/bookings")
    List<ObjectNode> allBookings(@RequestParam Map<String, String> filters, HttpServletRequest request) {
        rejectUnknown(filters, Set.of("date", "turfId", "studentId", "status", "search"));
        validateBookingFilters(filters);
        return http.read(request, "admin", actor -> bookings.all().stream()
            .filter(row -> matches(row, filters, "date", "turfId", "studentId", "status"))
            .filter(row -> search(row, filters.get("search"), "studentName", "turfName", "id"))
            .toList());
    }

    @PostMapping("/bookings")
    ResponseEntity<ObjectNode> createBooking(@NotNull(message = "Enter the request details.") @Valid @RequestBody Requests.AdminBooking input,
        @RequestHeader(name = "Idempotency-Key", required = false) String key, HttpServletRequest request) {
        return created(http.write(request, "admin", actor -> {
            limits.book(request.getRemoteAddr(), actor.path("id").asText());
            ObjectNode student = student(input.studentId());
            return bookings.create(actor, student, input.body(), key, true);
        }));
    }

    @PostMapping("/bookings/{id}/cancel")
    ObjectNode cancel(@PathVariable @NotBlank(message = "That record ID is not valid.") @Size(max = 80, message = "That record ID is not valid.")
        @Pattern(regexp = Requests.ID, message = "That record ID is not valid.") String id,
        @NotNull(message = "Enter the request details.") @Valid @RequestBody Requests.Reason input, HttpServletRequest request) {
        return http.write(request, "admin", actor -> bookings.cancel(actor, id, input.reason(), true));
    }

    @PostMapping("/bookings/{id}/move")
    ObjectNode move(@PathVariable @NotBlank(message = "That record ID is not valid.") @Size(max = 80, message = "That record ID is not valid.")
        @Pattern(regexp = Requests.ID, message = "That record ID is not valid.") String id,
        @NotNull(message = "Enter the request details.") @Valid @RequestBody Requests.Move input, HttpServletRequest request) {
        return http.write(request, "admin", actor -> bookings.move(actor, id, input.body()));
    }

    @GetMapping("/blocks")
    List<ObjectNode> blocks(HttpServletRequest request) {
        return http.read(request, "admin", actor -> store.list("block"));
    }

    @PostMapping("/blocks")
    ResponseEntity<ObjectNode> block(@NotNull(message = "Enter the request details.") @Valid @RequestBody Requests.Block input, HttpServletRequest request) {
        return created(http.write(request, "admin", actor -> bookings.block(actor, input.body())));
    }

    @DeleteMapping("/blocks/{id}")
    ResponseEntity<Void> unblock(@PathVariable @NotBlank(message = "That record ID is not valid.") @Size(max = 80, message = "That record ID is not valid.")
        @Pattern(regexp = Requests.ID, message = "That record ID is not valid.") String id, HttpServletRequest request) {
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
    ObjectNode updateSetting(@PathVariable @NotBlank(message = "That setting key is not valid.") @Size(max = 60, message = "That setting key is not valid.")
        @Pattern(regexp = "^[A-Za-z][A-Za-z0-9_]{0,59}$", message = "That setting key is not valid.") String key,
        @NotNull(message = "Enter the request details.") @Valid @RequestBody Requests.Setting input, HttpServletRequest request) {
        return http.write(request, "admin", actor -> schedule.updateSetting(actor, key, input.body()));
    }

    @GetMapping("/students")
    List<ObjectNode> students(@RequestParam Map<String, String> filters, HttpServletRequest request) {
        rejectUnknown(filters, Set.of("departmentId", "search", "blocked", "needsVerification"));
        validateStudentFilters(filters);
        return http.read(request, "admin", actor -> store.list("user").stream().filter(row -> is(row, "role", "student"))
            .filter(row -> matches(row, filters, "departmentId"))
            .filter(row -> !filters.containsKey("blocked") || row.path("blocked").asBoolean() == Boolean.parseBoolean(filters.get("blocked")))
            .filter(row -> !Boolean.parseBoolean(filters.get("needsVerification")) || !row.path("rollNumberVerified").asBoolean())
            .filter(row -> search(row, filters.get("search"), "name", "email", "studentId", "rollNumber", "department", "programmeName"))
            .map(Accounts::view).toList());
    }

    @PostMapping("/students/{id}/block")
    ObjectNode blockStudent(@PathVariable @NotBlank(message = "That record ID is not valid.") @Size(max = 80, message = "That record ID is not valid.")
        @Pattern(regexp = Requests.ID, message = "That record ID is not valid.") String id,
        @NotNull(message = "Enter the request details.") @Valid @RequestBody Requests.StudentBlock input, HttpServletRequest request) {
        return http.write(request, "admin", actor -> {
            String reason = input.reason();
            String end = input.until() == null ? null : date(input.until(), "until").toString();
            ObjectNode before = student(id);
            ObjectNode after = before.deepCopy().put("blocked", true).put("blockReason", reason).put("accountStatus", "blocked");
            if (end == null) after.remove("blockUntil");
            else after.put("blockUntil", end);
            saveStudent(actor, "block_student", before, after, reason);
            // A paused account loses every open session at once.
            accounts.revokeAll(id);
            activity.notify(id, "suspension_started", "Booking paused", reason + (end == null ? "" : " Until " + end), null);
            return Accounts.view(after);
        });
    }

    @PostMapping("/students/{id}/unblock")
    ObjectNode unblockStudent(@PathVariable @NotBlank(message = "That record ID is not valid.") @Size(max = 80, message = "That record ID is not valid.")
        @Pattern(regexp = Requests.ID, message = "That record ID is not valid.") String id, HttpServletRequest request) {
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
    ObjectNode history(@PathVariable @NotBlank(message = "That record ID is not valid.") @Size(max = 80, message = "That record ID is not valid.")
        @Pattern(regexp = Requests.ID, message = "That record ID is not valid.") String id, HttpServletRequest request) {
        return http.read(request, "admin", actor -> {
            student(id);
            ObjectNode output = object();
            var rows = output.putArray("bookings");
            bookings.all().stream().filter(row -> is(row, "studentId", id)).forEach(rows::add);
            return output;
        });
    }

    @PostMapping("/students/{id}/verify")
    ObjectNode verify(@PathVariable @NotBlank(message = "That record ID is not valid.") @Size(max = 80, message = "That record ID is not valid.")
        @Pattern(regexp = Requests.ID, message = "That record ID is not valid.") String id,
        @NotNull(message = "Enter the request details.") @Valid @RequestBody Requests.Note input, HttpServletRequest request) {
        return http.write(request, "admin", actor -> {
            String note = input.note();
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
    ObjectNode academic(@PathVariable @NotBlank(message = "That record ID is not valid.") @Size(max = 80, message = "That record ID is not valid.")
        @Pattern(regexp = Requests.ID, message = "That record ID is not valid.") String id,
        @NotNull(message = "Enter the request details.") @Valid @RequestBody Requests.AcademicRecord input, HttpServletRequest request) {
        return http.write(request, "admin", actor -> {
            int year = input.year();
            int semester = input.semester();
            String reason = input.reason();
            ObjectNode before = student(id);
            ObjectNode after = before.deepCopy().put("currentYear", year).put("year", year).put("currentSemester", semester)
                .put("academicSource", "self_reported").put("academicUpdatedAt", activity.now());
            return saveStudent(actor, "correct_academic_record", before, after, reason);
        });
    }

    @PostMapping("/students/{id}/flag")
    ObjectNode flag(@PathVariable @NotBlank(message = "That record ID is not valid.") @Size(max = 80, message = "That record ID is not valid.")
        @Pattern(regexp = Requests.ID, message = "That record ID is not valid.") String id,
        @NotNull(message = "Enter the request details.") @Valid @RequestBody Requests.Reason input, HttpServletRequest request) {
        return http.write(request, "admin", actor -> {
            String reason = input.reason();
            ObjectNode before = student(id);
            ObjectNode after = before.deepCopy().put("rollNumberVerified", false).put("verificationNote", reason);
            return saveStudent(actor, "flag_roll_number", before, after, reason);
        });
    }

    @GetMapping("/audit-log")
    List<ObjectNode> audit(@RequestParam(required = false) @Min(value = 0, message = "Use a limit from 0 to 1000.")
        @Max(value = 1000, message = "Use a limit from 0 to 1000.") Integer limit, HttpServletRequest request) {
        return http.read(request, "admin", actor -> HttpSupport.limited(activity.recent("audit"), limit));
    }

    /**
     * Query filters are part of the input surface too. A date, an enum or a
     * record ID from the URL is checked before it reaches a comparison, so a
     * typo is a calm 400 instead of an empty list or an internal error.
     */
    private void validateBookingFilters(Map<String, String> filters) {
        if (filters.containsKey("date")) date(filters.get("date"));
        if (filters.containsKey("status")
            && !Set.of("confirmed", "cancelled", "completed", "cancelled_by_admin").contains(filters.get("status"))) {
            throw ApiError.invalidField("status", "Choose a valid booking status.");
        }
        length(filters, "turfId", 60);
        length(filters, "studentId", 60);
        length(filters, "search", 100);
        validIdFilter(filters, "turfId");
        validIdFilter(filters, "studentId");
    }

    private void validateStudentFilters(Map<String, String> filters) {
        length(filters, "departmentId", 40);
        length(filters, "search", 100);
        validIdFilter(filters, "departmentId");
        booleanFilter(filters, "blocked");
        booleanFilter(filters, "needsVerification");
    }

    private void length(Map<String, String> filters, String name, int max) {
        String value = filters.get(name);
        if (value != null && value.length() > max) throw ApiError.invalidField(name, "That " + name + " is too long.");
    }

    private void validIdFilter(Map<String, String> filters, String name) {
        String value = filters.get(name);
        if (value != null && !value.matches(Requests.ID)) {
            throw ApiError.invalidField(name, "That " + name + " is not valid.");
        }
    }

    private void rejectUnknown(Map<String, String> values, Set<String> allowed) {
        values.keySet().stream().filter(name -> !allowed.contains(name)).findFirst().ifPresent(name -> {
            throw ApiError.invalidField(name, "This parameter is not accepted.");
        });
    }

    private void booleanFilter(Map<String, String> filters, String name) {
        String value = filters.get(name);
        if (value != null && !value.equals("true") && !value.equals("false")) {
            throw ApiError.invalidField(name, "Use true or false.");
        }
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
