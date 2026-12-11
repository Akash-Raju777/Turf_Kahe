package edu.kahe.turf;

import static edu.kahe.turf.Fields.object;

import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * The request shapes the API accepts.
 *
 * <p>Each record is the bean-validation gate in front of a controller. The
 * service still checks the same rules again in {@link Fields}, because a
 * controller is not the only caller and the server must never trust the app.
 * A body that names a field the record does not have is rejected by Jackson
 * (see {@code spring.jackson.deserialization.fail-on-unknown-properties}), so
 * a hidden or misspelled field fails loudly instead of being ignored.
 *
 * <p>Every message here is written for a student or a staff member. None of
 * them mentions an exception, a class name or a database.
 *
 * <p>College-email OTP is on hold. When it ships, add an {@code otp} component
 * to {@link Register} (and a verification request) with
 * {@code @NotBlank @Pattern(regexp = "\\d{6}")}. The app deliberately has no
 * OTP field today.
 */
final class Requests {
    private Requests() {}

    /** Free text a person reads: letters, spaces and normal punctuation, never markup or control characters. */
    static final String PLAIN_TEXT = "^[^<>\\p{Cntrl}]*$";
    static final String DATE = "^[0-9]{4}-[0-9]{2}-[0-9]{2}$";
    static final String TIME = "^[0-9]{2}:[0-9]{2}$";
    static final String ROLL = "^[A-Za-z0-9-]{2,20}$";
    static final String ID = "^[A-Za-z0-9_-]{1,80}$";

    record Login(
        @NotBlank(message = "Enter your college email.")
        @Size(max = 254, message = "That email address is too long.")
        @Email(message = "Enter a valid college email address.")
        String email,
        @NotBlank(message = "Enter your password.")
        @Size(max = 72, message = "Password is too long.")
        String password) {
        ObjectNode body() {
            return object("email", email, "password", password);
        }
    }

    record Register(
        @NotBlank(message = "Enter your full name.")
        @Size(min = 3, max = 80, message = "Use 3 to 80 characters for your name.")
        @Pattern(regexp = PLAIN_TEXT, message = "Use letters and normal punctuation only.")
        String fullName,
        @NotBlank(message = "Enter your college email.")
        @Size(max = 254, message = "That email address is too long.")
        @Email(message = "Enter a valid college email address.")
        String email,
        @NotBlank(message = "Enter a password.")
        @Size(max = 72, message = "Password is too long.")
        String password,
        @NotBlank(message = "Enter your roll number.")
        @Pattern(regexp = ROLL, message = "Use 2 to 20 letters, numbers or hyphens for your roll number.")
        String rollNumber,
        @NotBlank(message = "Choose your department.")
        @Size(max = 40, message = "That department is not valid.")
        @Pattern(regexp = ID, message = "That department is not valid.")
        String departmentId,
        @NotBlank(message = "Choose your programme.")
        @Size(max = 40, message = "That programme is not valid.")
        @Pattern(regexp = ID, message = "That programme is not valid.")
        String programmeId,
        @NotNull(message = "Choose your programme duration.")
        @Min(value = 1, message = "Choose your programme duration.")
        @Max(value = 10, message = "Choose your programme duration.")
        Integer programmeDurationYears,
        @NotNull(message = "Choose your admission year.")
        @Min(value = 2000, message = "Choose a valid admission year.")
        @Max(value = 2100, message = "Choose a valid admission year.")
        Integer admissionYear,
        @Min(value = 1, message = "Choose a valid academic year.")
        @Max(value = 20, message = "Choose a valid academic year.")
        Integer currentYear,
        @Min(value = 1, message = "Choose a valid semester.")
        @Max(value = 20, message = "Choose a valid semester.")
        Integer currentSemester,
        @Min(value = 2000, message = "Choose a valid graduation year.")
        @Max(value = 2200, message = "Choose a valid graduation year.")
        Integer graduationYear,
        @Pattern(regexp = "calendar|self_reported", message = "Choose a valid academic source.")
        String academicSource) {
        ObjectNode body() {
            return object("fullName", fullName, "email", email, "password", password,
                "rollNumber", rollNumber, "departmentId", departmentId, "programmeId", programmeId,
                "programmeDurationYears", programmeDurationYears, "admissionYear", admissionYear,
                "currentYear", currentYear, "currentSemester", currentSemester,
                "graduationYear", graduationYear, "academicSource", academicSource);
        }
    }

    record ProfilePatch(
        @Size(min = 3, max = 80, message = "Use 3 to 80 characters for your name.")
        @Pattern(regexp = PLAIN_TEXT, message = "Use letters and normal punctuation only.")
        String name) {
        ObjectNode body() {
            return object("name", name);
        }
    }

    record PasswordChange(
        @NotBlank(message = "Enter your current password.")
        @Size(max = 200, message = "Password is too long.")
        String currentPassword,
        @NotBlank(message = "Enter a new password.")
        @Size(max = 200, message = "Password is too long.")
        String newPassword) {
        ObjectNode body() {
            return object("currentPassword", currentPassword, "newPassword", newPassword);
        }
    }

    record Booking(
        @NotBlank(message = "Choose a turf.")
        @Size(max = 60, message = "That turf is not valid.")
        @Pattern(regexp = ID, message = "That turf is not valid.")
        String turfId,
        @NotBlank(message = "Choose a sport.")
        @Size(max = 60, message = "That sport is not valid.")
        String sport,
        @NotBlank(message = "Choose a date.")
        @Pattern(regexp = DATE, message = "Use YYYY-MM-DD for the date.")
        String date,
        @NotBlank(message = "Choose a slot.")
        @Size(max = 80, message = "That slot is not valid.")
        @Pattern(regexp = ID, message = "That slot is not valid.")
        String slotId) {
        ObjectNode body() {
            return object("turfId", turfId, "sport", sport, "date", date, "slotId", slotId);
        }
    }

    record AdminBooking(
        @NotBlank(message = "Choose a turf.")
        @Size(max = 60, message = "That turf is not valid.")
        @Pattern(regexp = ID, message = "That turf is not valid.")
        String turfId,
        @NotBlank(message = "Choose a sport.")
        @Size(max = 60, message = "That sport is not valid.")
        String sport,
        @NotBlank(message = "Choose a student.")
        @Size(max = 60, message = "That student is not valid.")
        @Pattern(regexp = ID, message = "That student is not valid.")
        String studentId,
        @NotBlank(message = "Choose a date.")
        @Pattern(regexp = DATE, message = "Use YYYY-MM-DD for the date.")
        String date,
        @NotBlank(message = "Choose a slot.")
        @Size(max = 80, message = "That slot is not valid.")
        @Pattern(regexp = ID, message = "That slot is not valid.")
        String slotId,
        @NotBlank(message = "Enter a reason.")
        @Size(min = 3, max = 500, message = "Use 3 to 500 characters for the reason.")
        @Pattern(regexp = PLAIN_TEXT, message = "Use letters and normal punctuation only.")
        String reason) {
        ObjectNode body() {
            return object("turfId", turfId, "sport", sport, "studentId", studentId, "date", date,
                "slotId", slotId, "reason", reason);
        }
    }

    record Move(
        @NotBlank(message = "Choose a turf.")
        @Size(max = 60, message = "That turf is not valid.")
        @Pattern(regexp = ID, message = "That turf is not valid.")
        String newTurfId,
        @NotBlank(message = "Choose a date.")
        @Pattern(regexp = DATE, message = "Use YYYY-MM-DD for the date.")
        String newDate,
        @NotBlank(message = "Choose a slot.")
        @Size(max = 80, message = "That slot is not valid.")
        @Pattern(regexp = ID, message = "That slot is not valid.")
        String newSlotId,
        @NotBlank(message = "Enter a reason.")
        @Size(min = 3, max = 500, message = "Use 3 to 500 characters for the reason.")
        @Pattern(regexp = PLAIN_TEXT, message = "Use letters and normal punctuation only.")
        String reason,
        @Size(max = 60, message = "That sport is not valid.")
        String newSport) {
        ObjectNode body() {
            return object("newTurfId", newTurfId, "newDate", newDate, "newSlotId", newSlotId,
                "newSport", newSport, "reason", reason);
        }
    }

    record Block(
        @NotBlank(message = "Choose a turf.")
        @Size(max = 60, message = "That turf is not valid.")
        @Pattern(regexp = ID, message = "That turf is not valid.")
        String turfId,
        @Pattern(regexp = DATE, message = "Use YYYY-MM-DD for the date.")
        String date,
        @Size(max = 80, message = "That slot is not valid.")
        @Pattern(regexp = ID, message = "That slot is not valid.")
        String slotId,
        @NotBlank(message = "Enter a reason.")
        @Size(min = 3, max = 500, message = "Use 3 to 500 characters for the reason.")
        @Pattern(regexp = PLAIN_TEXT, message = "Use letters and normal punctuation only.")
        String reason,
        List<@NotBlank(message = "That booking is not valid.") @Size(max = 80, message = "That booking is not valid.")
            @Pattern(regexp = ID, message = "That booking is not valid.") String> confirmedBookingIds) {
        ObjectNode body() {
            return object("turfId", turfId, "date", date, "slotId", slotId, "reason", reason,
                "confirmedBookingIds", confirmedBookingIds);
        }
    }

    record Reason(
        @NotBlank(message = "Enter a reason.")
        @Size(min = 3, max = 500, message = "Use 3 to 500 characters for the reason.")
        @Pattern(regexp = PLAIN_TEXT, message = "Use letters and normal punctuation only.")
        String reason) {
        ObjectNode body() {
            return object("reason", reason);
        }
    }

    record StudentBlock(
        @NotBlank(message = "Enter a reason.")
        @Size(min = 3, max = 500, message = "Use 3 to 500 characters for the reason.")
        @Pattern(regexp = PLAIN_TEXT, message = "Use letters and normal punctuation only.")
        String reason,
        @Pattern(regexp = DATE, message = "Use YYYY-MM-DD for the date.")
        String until) {
        ObjectNode body() {
            return object("reason", reason, "until", until);
        }
    }

    record Note(
        @NotBlank(message = "Enter a note.")
        @Size(min = 3, max = 500, message = "Use 3 to 500 characters for the note.")
        @Pattern(regexp = PLAIN_TEXT, message = "Use letters and normal punctuation only.")
        String note) {
        ObjectNode body() {
            return object("note", note);
        }
    }

    record AcademicRecord(
        @NotNull(message = "Choose the academic year.")
        @Min(value = 1, message = "Choose an academic year from 1 to 10.")
        @Max(value = 10, message = "Choose an academic year from 1 to 10.")
        Integer year,
        @NotNull(message = "Choose the semester.")
        @Min(value = 1, message = "Choose a semester from 1 to 20.")
        @Max(value = 20, message = "Choose a semester from 1 to 20.")
        Integer semester,
        @NotBlank(message = "Enter a reason.")
        @Size(min = 3, max = 500, message = "Use 3 to 500 characters for the reason.")
        @Pattern(regexp = PLAIN_TEXT, message = "Use letters and normal punctuation only.")
        String reason) {
        ObjectNode body() {
            return object("year", year, "semester", semester, "reason", reason);
        }
    }

    record Turf(
        @Size(max = 80, message = "Use up to 80 characters for the turf name.")
        String name,
        @Size(max = 1000, message = "Use up to 1000 characters for the description.")
        String description,
        @Size(max = 500, message = "That photo reference is too long.")
        String photoUrl,
        List<@NotBlank(message = "That amenity is not valid.") @Size(max = 80, message = "That amenity is not valid.") String> amenities,
        List<@NotBlank(message = "That sport is not valid.") @Size(max = 60, message = "That sport is not valid.") String> sports,
        List<@NotNull(message = "That weekday is not valid.") @Min(value = 0, message = "Use weekdays 0 through 6.") @Max(value = 6, message = "Use weekdays 0 through 6.") Integer> openDays,
        Boolean enabled) {
        ObjectNode body() {
            return object("name", name, "description", description, "photoUrl", photoUrl,
                "amenities", amenities, "sports", sports, "openDays", openDays, "enabled", enabled);
        }
    }

    record Slot(
        @Size(max = 60, message = "That turf is not valid.")
        @Pattern(regexp = ID, message = "That turf is not valid.")
        String turfId,
        @Min(value = 0, message = "Use weekdays 0 through 6.")
        @Max(value = 6, message = "Use weekdays 0 through 6.")
        Integer weekday,
        @Pattern(regexp = TIME, message = "Use 24-hour HH:mm times.")
        String startTime,
        @Pattern(regexp = TIME, message = "Use 24-hour HH:mm times.")
        String endTime,
        @Min(value = 0, message = "Use a slot order from 0 to 10000.")
        @Max(value = 10000, message = "Use a slot order from 0 to 10000.")
        Integer order,
        Boolean enabled) {
        ObjectNode body() {
            return object("turfId", turfId, "weekday", weekday, "startTime", startTime,
                "endTime", endTime, "order", order, "enabled", enabled);
        }
    }

    record Enabled(
        @NotNull(message = "Choose whether this turf is open.")
        Boolean enabled) {
        ObjectNode body() {
            return object("enabled", enabled);
        }
    }

    record Setting(
        @NotNull(message = "Enter a value.")
        Integer value) {
        ObjectNode body() {
            return object("value", value);
        }
    }
}
