package edu.kahe.turf;

final class ApiError extends RuntimeException {
    final int status;
    final String code;

    ApiError(int status, String code, String message) {
        super(message);
        this.status = status;
        this.code = code;
    }

    static ApiError invalid(String message) {
        return new ApiError(400, "INVALID_INPUT", message);
    }

    static ApiError missing(String message) {
        return new ApiError(404, "NOT_FOUND", message);
    }

    static ApiError conflict(String code, String message) {
        return new ApiError(409, code, message);
    }
}
