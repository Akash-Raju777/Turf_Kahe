package edu.kahe.turf;

import static edu.kahe.turf.Fields.*;

import com.fasterxml.jackson.databind.JsonMappingException;
import com.fasterxml.jackson.databind.exc.UnrecognizedPropertyException;
import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.ConstraintViolationException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.stereotype.Component;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.bind.MissingRequestValueException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

@Component
class HttpSupport implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(HttpSupport.class);
    private final Store store;
    private final Accounts accounts;
    private final Schedule schedule;

    HttpSupport(Store store, Accounts accounts, Schedule schedule) {
        this.store = store;
        this.accounts = accounts;
        this.schedule = schedule;
    }

    @Override
    public void run(ApplicationArguments arguments) {
        store.write(() -> {
            schedule.seed();
            accounts.seed();
            int converted = accounts.convertLegacyHashes();
            if (converted > 0) log.info("Replaced {} plain-text password(s) with BCrypt hashes.", converted);
            return null;
        });
    }

    String token(HttpServletRequest request) {
        String authorization = request.getHeader("Authorization");
        return authorization != null && authorization.startsWith("Bearer ") ? authorization.substring(7) : null;
    }

    ObjectNode optional(HttpServletRequest request) {
        String token = token(request);
        ObjectNode user = accounts.user(token);
        if (token != null && user == null) throw new ApiError(401, "INVALID_SESSION", "Please sign in again.");
        return user;
    }

    <T> T read(HttpServletRequest request, String role, Function<ObjectNode, T> action) {
        return action.apply(accounts.require(optional(request), role));
    }

    <T> T write(HttpServletRequest request, String role, Function<ObjectNode, T> action) {
        return store.write(() -> read(request, role, action));
    }

    static ResponseEntity<Void> empty() {
        return ResponseEntity.noContent().build();
    }

    static List<ObjectNode> limited(List<ObjectNode> rows, Integer limit) {
        if (limit == null) return rows;
        if (limit < 0) throw ApiError.invalidField("limit", "Use a limit from 0 to 1000.");
        return rows.stream().limit(limit).toList();
    }
}

@RestControllerAdvice
class HttpErrors {
    @ExceptionHandler(ApiError.class)
    ResponseEntity<ObjectNode> api(ApiError error) {
        ObjectNode body = object("code", error.code, "message", error.getMessage());
        if (!error.fieldErrors.isEmpty()) {
            ObjectNode fields = body.putObject("fieldErrors");
            error.fieldErrors.forEach(fields::put);
        }
        return ResponseEntity.status(error.status).body(body);
    }

    /** Bean Validation on a request body: one calm message per field. */
    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<ObjectNode> fieldValidation(MethodArgumentNotValidException error) {
        Map<String, String> fields = new LinkedHashMap<>();
        for (FieldError field : error.getBindingResult().getFieldErrors()) {
            fields.putIfAbsent(field.getField(), clean(field.getDefaultMessage()));
        }
        return invalid(fields);
    }

    /** Constraints declared directly on a handler parameter (query or path). */
    @ExceptionHandler(ConstraintViolationException.class)
    ResponseEntity<ObjectNode> constraintValidation(ConstraintViolationException error) {
        Map<String, String> fields = new LinkedHashMap<>();
        for (ConstraintViolation<?> violation : error.getConstraintViolations()) {
            String path = violation.getPropertyPath().toString();
            String name = path.contains(".") ? path.substring(path.lastIndexOf('.') + 1) : path;
            fields.putIfAbsent(name, clean(violation.getMessage()));
        }
        return invalid(fields);
    }

    /**
     * An unreadable body. A known field with the wrong type, an unknown field
     * and broken JSON each get their own calm answer; no parser text is echoed.
     */
    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<ObjectNode> unreadable(HttpMessageNotReadableException error) {
        Throwable cause = error.getMostSpecificCause();
        if (cause instanceof UnrecognizedPropertyException unknown) {
            return invalid(Map.of(unknown.getPropertyName(), "This field is not accepted."));
        }
        if (cause instanceof JsonMappingException mapping) {
            for (int index = mapping.getPath().size() - 1; index >= 0; index--) {
                String field = mapping.getPath().get(index).getFieldName();
                if (field != null) return invalid(Map.of(field, "This field has the wrong type."));
            }
            return api(ApiError.invalid("The request body could not be read."));
        }
        return api(ApiError.invalid("The request body is not valid JSON."));
    }

    @ExceptionHandler({MethodArgumentTypeMismatchException.class, MissingRequestValueException.class})
    ResponseEntity<ObjectNode> invalid(Exception error) {
        if (error instanceof MethodArgumentTypeMismatchException mismatch) {
            return invalid(Map.of(mismatch.getName(), "Enter a valid value."));
        }
        if (error instanceof MissingServletRequestParameterException missing) {
            return invalid(Map.of(missing.getParameterName(), "This value is required."));
        }
        return api(ApiError.invalid("Please check the request parameters."));
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    ResponseEntity<ObjectNode> tooLarge(MaxUploadSizeExceededException error) {
        return ResponseEntity.status(413).body(object("code", "PAYLOAD_TOO_LARGE",
            "message", "The request body is too large."));
    }

    @ExceptionHandler(Bookings.BlockConfirmation.class)
    ResponseEntity<ObjectNode> block(Bookings.BlockConfirmation error) {
        ObjectNode body = object("code", "BLOCK_CONFIRMATION_REQUIRED",
            "message", "Review the affected bookings before confirming this block.");
        var ids = body.putArray("affectedBookingIds");
        error.affected.forEach(ids::add);
        return ResponseEntity.status(409).body(body);
    }

    /** Unexpected failures stay in the same safe error shape in every profile. */
    @ExceptionHandler(Exception.class)
    ResponseEntity<ObjectNode> unexpected(Exception ignored) {
        return ResponseEntity.internalServerError().body(object("code", "INTERNAL_ERROR",
            "message", "The request could not be completed. Please try again."));
    }

    private ResponseEntity<ObjectNode> invalid(Map<String, String> fields) {
        Map<String, String> clean = new LinkedHashMap<>();
        fields.forEach((field, message) -> clean.put(field, clean(message)));
        if (clean.isEmpty()) return api(ApiError.invalid("Please check the highlighted fields."));
        return api(ApiError.invalidFields(clean));
    }

    /** A validation message is ours; if a library ever supplies one, keep it short and plain. */
    private String clean(String message) {
        if (message == null || message.isBlank()) return "Please check this field.";
        String text = message.replaceAll("\\s+", " ").strip();
        return text.length() > 200 ? text.substring(0, 200) : text;
    }
}
