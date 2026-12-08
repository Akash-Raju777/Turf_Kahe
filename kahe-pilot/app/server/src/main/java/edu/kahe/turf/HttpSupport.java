package edu.kahe.turf;

import static edu.kahe.turf.Fields.*;

import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.function.Function;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.stereotype.Component;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.bind.MissingRequestValueException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@Component
class HttpSupport implements ApplicationRunner {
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
        return action.apply(Accounts.require(optional(request), role));
    }

    <T> T write(HttpServletRequest request, String role, Function<ObjectNode, T> action) {
        return store.write(() -> read(request, role, action));
    }

    static ResponseEntity<Void> empty() {
        return ResponseEntity.noContent().build();
    }

    static List<ObjectNode> limited(List<ObjectNode> rows, Integer limit) {
        if (limit == null) return rows;
        if (limit < 0) throw ApiError.invalid("Limit must be nonnegative.");
        return rows.stream().limit(limit).toList();
    }
}

@RestControllerAdvice
class HttpErrors {
    @ExceptionHandler(ApiError.class)
    ResponseEntity<ObjectNode> api(ApiError error) {
        return ResponseEntity.status(error.status).body(object("code", error.code, "message", error.getMessage()));
    }

    @ExceptionHandler(Bookings.BlockConfirmation.class)
    ResponseEntity<ObjectNode> block(Bookings.BlockConfirmation error) {
        ObjectNode body = object("code", "BLOCK_CONFIRMATION_REQUIRED",
            "message", "Review the affected bookings before confirming this block.");
        var ids = body.putArray("affectedBookingIds");
        error.affected.forEach(ids::add);
        return ResponseEntity.status(409).body(body);
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class, MissingRequestValueException.class})
    ResponseEntity<ObjectNode> invalid(Exception error) {
        return api(ApiError.invalid("The request body or parameters are invalid."));
    }
}
