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
import java.net.URI;
import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.validation.annotation.Validated;

@RestController
@RequestMapping("/api")
@Validated
class PublicController {
    private static final String GUEST_COOKIE = "kahe_guest";
    private static final String ONBOARDING_COOKIE = "kahe_onboarding";
    private final Store store;
    private final Accounts accounts;
    private final Schedule schedule;
    private final Bookings bookings;
    private final Activity activity;
    private final HttpSupport http;
    private final RequestLimits limits;

    PublicController(Store store, Accounts accounts, Schedule schedule, Bookings bookings, Activity activity,
        HttpSupport http, RequestLimits limits) {
        this.store = store;
        this.accounts = accounts;
        this.schedule = schedule;
        this.bookings = bookings;
        this.activity = activity;
        this.http = http;
        this.limits = limits;
    }

    @PostMapping("/auth/google")
    ObjectNode google() {
        throw Accounts.unavailable("GOOGLE_NOT_CONFIGURED", "Google sign-in is not configured.");
    }

    @PostMapping("/auth/login")
    ObjectNode login(@NotNull(message = "Enter the request details.") @Valid @RequestBody Requests.Login input, HttpServletRequest request,
        @RequestHeader(name = "X-Device-Label", required = false) String device) {
        return login(input, request, false, device);
    }

    @PostMapping("/auth/test-admin")
    ObjectNode staffLogin(@NotNull(message = "Enter the request details.") @Valid @RequestBody Requests.Login input, HttpServletRequest request,
        @RequestHeader(name = "X-Device-Label", required = false) String device) {
        return login(input, request, true, device);
    }

    private ObjectNode login(Requests.Login input, HttpServletRequest request, boolean admin, String device) {
        String email = input.email().strip().toLowerCase(java.util.Locale.ROOT);
        limits.login(request.getRemoteAddr(), email);
        return store.write(() -> accounts.login(input.body(), admin, device));
    }

    @PostMapping("/auth/register")
    ResponseEntity<ObjectNode> register(@NotNull(message = "Enter the request details.") @Valid @RequestBody Requests.Register input, HttpServletRequest request) {
        limits.login(request.getRemoteAddr(), input.email());
        return ResponseEntity.status(201).body(store.write(() -> accounts.register(input.body())));
    }

    @PostMapping("/auth/verification/resend")
    ResponseEntity<Void> resend(HttpServletRequest request) {
        http.read(request, null, user -> null);
        throw Accounts.unavailable("EMAIL_PROVIDER_NOT_CONFIGURED", "Email delivery is not configured.");
    }

    @PostMapping("/auth/verification/check")
    ObjectNode verify(HttpServletRequest request) {
        return store.write(() -> accounts.verify(http.optional(request)));
    }

    @GetMapping("/auth/profile")
    ObjectNode profile(HttpServletRequest request) {
        return http.read(request, null, Accounts::view);
    }

    @PatchMapping("/auth/profile")
    ObjectNode profile(@NotNull(message = "Enter the request details.") @Valid @RequestBody Requests.ProfilePatch patch, HttpServletRequest request) {
        return http.write(request, null, user -> {
            ObjectNode body = patch.body();
            if (body.has("name")) {
                String name = required(body, "name").strip().replaceAll("\\s+", " ");
                if (name.length() < 3) throw ApiError.invalidField("name", "Enter your full name.");
                user.put("name", name);
                store.put("user", user.path("id").asText(), user);
            }
            return Accounts.view(user);
        });
    }

    @PostMapping("/auth/guest")
    ResponseEntity<ObjectNode> guest(HttpServletRequest request) {
        ObjectNode session = accounts.guest();
        String value = session.path("id").asText() + "_" + session.path("createdAt").asText();
        return ResponseEntity.status(201).header(HttpHeaders.SET_COOKIE, cookie(request, GUEST_COOKIE, value, 43200))
            .body(session);
    }

    @GetMapping("/auth/session")
    com.fasterxml.jackson.databind.JsonNode session(HttpServletRequest request,
        @CookieValue(name = GUEST_COOKIE, required = false) String guest) {
        String token = http.token(request);
        if (token != null) {
            ObjectNode session = accounts.session(token);
            return session == null ? com.fasterxml.jackson.databind.node.NullNode.instance : session;
        }
        if (guest == null || !guest.matches("guest-[a-f0-9-]{36}_.{1,40}")) {
            return com.fasterxml.jackson.databind.node.NullNode.instance;
        }
        String[] values = guest.split("_", 2);
        return object("id", values[0], "mode", "guest", "isAuthenticated", false, "isGuest", true, "createdAt", values[1]);
    }

    @PostMapping("/auth/logout")
    ResponseEntity<Void> logout(HttpServletRequest request) {
        store.write(() -> {
            accounts.logout(http.token(request));
            return null;
        });
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, cookie(request, GUEST_COOKIE, "", 0)).build();
    }

    /** Signs the user out of every device. The current token is revoked too. */
    @PostMapping("/auth/logout-all")
    ResponseEntity<Void> logoutAll(HttpServletRequest request) {
        ObjectNode user = http.read(request, null, actor -> actor);
        store.write(() -> {
            accounts.revokeAll(user.path("id").asText());
            return null;
        });
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, cookie(request, GUEST_COOKIE, "", 0)).build();
    }

    /** Changes the password and ends every session, including the current one. */
    @PostMapping("/auth/password")
    ResponseEntity<Void> changePassword(@NotNull(message = "Enter the request details.") @Valid @RequestBody Requests.PasswordChange input, HttpServletRequest request) {
        return store.write(() -> {
            ObjectNode user = http.read(request, null, actor -> actor);
            accounts.changePassword(user, input.body());
            return empty();
        });
    }

    @GetMapping("/auth/current-user")
    ObjectNode currentUser(HttpServletRequest request) {
        ObjectNode user = accounts.user(http.token(request));
        return user == null ? object("error", "not_authenticated") : object("user", Accounts.view(user));
    }

    @GetMapping("/preferences/onboarding")
    boolean onboarding(@CookieValue(name = ONBOARDING_COOKIE, required = false) String seen) {
        return "1".equals(seen);
    }

    @PutMapping("/preferences/onboarding")
    ResponseEntity<Void> seeOnboarding(HttpServletRequest request) {
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE,
            cookie(request, ONBOARDING_COOKIE, "1", 31536000)).build();
    }

    @DeleteMapping("/preferences/onboarding")
    ResponseEntity<Void> resetOnboarding(HttpServletRequest request) {
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, cookie(request, ONBOARDING_COOKIE, "", 0)).build();
    }

    @GetMapping("/turfs")
    List<ObjectNode> turfs() {
        return store.list("turf");
    }

    @GetMapping("/turfs/{id}")
    com.fasterxml.jackson.databind.JsonNode turf(
        @PathVariable @NotBlank(message = "That record ID is not valid.") @Size(max = 80, message = "That record ID is not valid.")
        @Pattern(regexp = Requests.ID, message = "That record ID is not valid.") String id) {
        ObjectNode turf = store.find("turf", id);
        return turf == null ? com.fasterxml.jackson.databind.node.NullNode.instance : turf;
    }

    @GetMapping("/booking-settings")
    ObjectNode settings() {
        return schedule.settings();
    }

    @GetMapping("/turfs/{id}/slots")
    List<ObjectNode> slots(
        @PathVariable @NotBlank(message = "That record ID is not valid.") @Size(max = 80, message = "That record ID is not valid.")
        @Pattern(regexp = Requests.ID, message = "That record ID is not valid.") String id,
        @RequestParam(required = false) @Min(value = 0, message = "Use weekdays 0 through 6.")
        @Max(value = 6, message = "Use weekdays 0 through 6.") Integer weekday) {
        return schedule.slots(id, weekday);
    }

    @GetMapping("/turfs/{id}/booked-slot-ids")
    List<String> taken(
        @PathVariable @NotBlank(message = "That record ID is not valid.") @Size(max = 80, message = "That record ID is not valid.")
        @Pattern(regexp = Requests.ID, message = "That record ID is not valid.") String id,
        @RequestParam @NotBlank(message = "Choose a date.") @Pattern(regexp = Requests.DATE, message = "Use YYYY-MM-DD for the date.")
        String date) {
        Fields.date(date);
        return bookings.all().stream().filter(row -> is(row, "turfId", id) && is(row, "date", date)
            && is(row, "status", "confirmed")).map(row -> row.path("slotId").asText()).distinct().toList();
    }

    @GetMapping("/blocks")
    List<ObjectNode> blocks() {
        return store.list("block").stream().map(block -> {
            block.put("blockedBy", "staff");
            return block;
        }).toList();
    }

    @GetMapping("/bookings")
    List<ObjectNode> myBookings(HttpServletRequest request) {
        ObjectNode user = http.optional(request);
        return user == null || !is(user, "role", "student") || !user.path("emailVerified").asBoolean() ? List.of()
            : bookings.all().stream().filter(row -> is(row, "studentId", user.path("id").asText())).toList();
    }

    @GetMapping("/bookings/{id}")
    com.fasterxml.jackson.databind.JsonNode myBooking(
        @PathVariable @NotBlank(message = "That record ID is not valid.") @Size(max = 80, message = "That record ID is not valid.")
        @Pattern(regexp = Requests.ID, message = "That record ID is not valid.") String id, HttpServletRequest request) {
        return http.read(request, "student", user -> {
            ObjectNode booking = store.find("booking", id);
            // A missing booking and another student's booking look the same on
            // purpose: the ID alone must never reveal that a record exists.
            if (booking == null || !is(booking, "studentId", user.path("id").asText())) {
                throw ApiError.missing("Booking not found.");
            }
            return booking;
        });
    }

    @PostMapping("/bookings")
    ResponseEntity<ObjectNode> create(@NotNull(message = "Enter the request details.") @Valid @RequestBody Requests.Booking input,
        @RequestHeader(name = "Idempotency-Key", required = false) String key,
        @RequestHeader(name = "X-Turf-Rules-Agreed", required = false) String agreed, HttpServletRequest request) {
        ObjectNode booking = http.write(request, "student", student -> {
            if (!"true".equals(agreed)) {
                throw new ApiError(400, "AGREEMENT_REQUIRED", "Please agree to the turf rules and cancellation policy.");
            }
            limits.book(request.getRemoteAddr(), student.path("id").asText());
            return bookings.create(student, student, input.body(), key, false);
        });
        return ResponseEntity.created(URI.create("/api/bookings/" + booking.path("id").asText())).body(object("booking", booking));
    }

    @PostMapping("/bookings/{id}/cancel")
    ObjectNode cancel(
        @PathVariable @NotBlank(message = "That record ID is not valid.") @Size(max = 80, message = "That record ID is not valid.")
        @Pattern(regexp = Requests.ID, message = "That record ID is not valid.") String id, HttpServletRequest request) {
        return http.write(request, "student", student -> bookings.cancel(student, id, "Student cancellation", false));
    }

    @GetMapping("/notifications")
    List<ObjectNode> notifications(HttpServletRequest request) {
        ObjectNode user = http.optional(request);
        return user == null || !is(user, "role", "student") || !user.path("emailVerified").asBoolean() ? List.of()
            : activity.recent("notification").stream().filter(row -> is(row, "userId", user.path("id").asText())).toList();
    }

    @PostMapping("/notifications/{id}/read")
    ResponseEntity<Void> readNotification(
        @PathVariable @NotBlank(message = "That record ID is not valid.") @Size(max = 80, message = "That record ID is not valid.")
        @Pattern(regexp = Requests.ID, message = "That record ID is not valid.") String id, HttpServletRequest request) {
        return http.write(request, "student", user -> {
            ObjectNode notification = store.find("notification", id);
            if (notification == null || !is(notification, "userId", user.path("id").asText())) {
                throw ApiError.missing("Notification not found.");
            }
            store.put("notification", id, notification.put("read", true));
            return empty();
        });
    }

    private String cookie(HttpServletRequest request, String name, String value, int age) {
        return ResponseCookie.from(name, value).httpOnly(true).secure(request.isSecure()).sameSite("Strict")
            .path("/api").maxAge(age).build().toString();
    }
}
