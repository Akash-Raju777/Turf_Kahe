package edu.kahe.turf;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.UUID;

final class Fields {
    private Fields() {}

    static ObjectNode object(Object... pairs) {
        ObjectNode result = JsonNodeFactory.instance.objectNode();
        for (int index = 0; index < pairs.length; index += 2) {
            String name = (String) pairs[index];
            switch (pairs[index + 1]) {
                case String value -> result.put(name, value);
                case Boolean value -> result.put(name, value);
                case Integer value -> result.put(name, value);
                case Long value -> result.put(name, value);
                case JsonNode value -> result.set(name, value);
                case List<?> value -> {
                    var array = result.putArray(name);
                    for (Object item : value) {
                        switch (item) {
                            case String text -> array.add(text);
                            case Integer number -> array.add(number);
                            case Boolean flag -> array.add(flag);
                            case JsonNode node -> array.add(node);
                            case null -> { }
                            default -> throw new IllegalArgumentException("Unsupported item " + name);
                        }
                    }
                }
                case null -> { }
                default -> throw new IllegalArgumentException("Unsupported field " + name);
            }
        }
        return result;
    }

    static String id() {
        return UUID.randomUUID().toString();
    }

    /**
     * A second gate for required text. Bean Validation checks the request DTO
     * first; this keeps the service safe when it is called from anywhere else.
     */
    static String required(JsonNode body, String field) {
        JsonNode value = body.path(field);
        if (!value.isTextual() || value.asText().isBlank() || value.asText().length() > 500) {
            throw ApiError.invalidField(field, "Enter a valid " + field + ".");
        }
        return value.asText();
    }

    static String reason(JsonNode body) {
        String reason = required(body, "reason").strip();
        if (reason.length() < 3) throw ApiError.invalidField("reason", "Enter a reason of at least three characters.");
        return reason;
    }

    static int integer(JsonNode body, String field, int min, int max) {
        JsonNode value = body.path(field);
        if (!value.isIntegralNumber() || !value.canConvertToInt() || value.intValue() < min || value.intValue() > max) {
            throw ApiError.invalidField(field, field + " must be a whole number between " + min + " and " + max + ".");
        }
        return value.intValue();
    }

    static LocalDate date(String text) {
        return date(text, "date");
    }

    static LocalDate date(String text, String field) {
        try {
            if (text == null || !text.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}")) {
                throw ApiError.invalidField(field, "Use YYYY-MM-DD for dates.");
            }
            return LocalDate.parse(text);
        } catch (DateTimeParseException error) {
            throw ApiError.invalidField(field, "Enter a valid date.");
        }
    }

    static boolean is(JsonNode node, String field, String value) {
        return value != null && value.equals(node.path(field).asText());
    }
}
