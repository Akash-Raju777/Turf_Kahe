package edu.kahe.turf;

import java.util.Map;

/**
 * A refusal the app can show as-is. The optional {@code fieldErrors} map lets a
 * screen place the calm message next to the field that caused it. Nothing here
 * ever carries an exception, a stack trace or a database detail.
 */
final class ApiError extends RuntimeException {
    final int status;
    final String code;
    final Map<String, String> fieldErrors;

    ApiError(int status, String code, String message) {
        this(status, code, message, Map.of());
    }

    ApiError(int status, String code, String message, Map<String, String> fieldErrors) {
        super(message);
        this.status = status;
        this.code = code;
        this.fieldErrors = fieldErrors == null ? Map.of() : Map.copyOf(fieldErrors);
    }

    static ApiError invalid(String message) {
        return new ApiError(400, "INVALID_INPUT", message);
    }

    /** A 400 that names one field, so the app can show the message under it. */
    static ApiError invalidField(String field, String message) {
        return new ApiError(400, "INVALID_INPUT", message, Map.of(field, message));
    }

    /** A 400 that names several fields at once. The message repeats the first one. */
    static ApiError invalidFields(Map<String, String> fields) {
        String first = fields.values().stream().findFirst().orElse("Please check the highlighted fields.");
        return new ApiError(400, "INVALID_INPUT", first, fields);
    }

    static ApiError missing(String message) {
        return new ApiError(404, "NOT_FOUND", message);
    }

    static ApiError conflict(String code, String message) {
        return new ApiError(409, code, message);
    }
}
