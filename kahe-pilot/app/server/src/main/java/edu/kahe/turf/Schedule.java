package edu.kahe.turf;

import static edu.kahe.turf.Fields.*;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.time.LocalTime;
import java.time.format.DateTimeParseException;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

@Service
class Schedule {
    private static final List<String> AMENITIES = List.of("Restrooms", "Drinking Water", "Clean & Safe", "Night Stadium Lighting", "First Aid");
    private static final List<String> STARTS = List.of("15:30", "16:45", "18:00", "19:15", "20:30", "21:45");
    private static final List<String> ENDS = List.of("16:30", "17:45", "19:00", "20:15", "21:30", "22:45");
    private static final List<String> TURF_FIELDS = List.of("name", "description", "photoUrl", "amenities", "sports", "openDays", "enabled");
    private static final List<String> SLOT_FIELDS = List.of("turfId", "weekday", "startTime", "endTime", "order", "enabled");
    private static final Map<String, Integer> DEFAULTS = Map.of("dailyLimit", 1, "bookingWindowDays", 7, "bookingClosesMinutesBeforeStart", 15);
    private final Store store;
    private final Activity activity;

    Schedule(Store store, Activity activity) {
        this.store = store;
        this.activity = activity;
    }

    void seed() {
        if (store.find("meta", "seeded") != null) return;
        for (int number = 1; number <= 3; number++) {
            String turf = "turf-" + number;
            ObjectNode entry = object("id", turf, "name", "Turf " + number, "enabled", true,
                "createdAt", activity.now(), "updatedAt", activity.now(), "description", "Campus sports turf");
            var sports = entry.putArray("sports");
            if (number != 3) sports.add("Box Cricket");
            sports.add("5-a-side Football");
            if (number == 3) sports.add("7-a-side Football").add("Handball");
            var amenities = entry.putArray("amenities");
            AMENITIES.forEach(amenities::add);
            var days = entry.putArray("openDays");
            for (int weekday = 0; weekday < 7; weekday++) {
                days.add(weekday);
                for (int order = 0; order < STARTS.size(); order++) {
                    String slot = "slot-" + turf + "-" + weekday + "-" + order;
                    store.put("slot", slot, object("id", slot, "turfId", turf, "weekday", weekday, "order", order,
                        "startTime", STARTS.get(order), "endTime", ENDS.get(order), "enabled", true));
                }
            }
            store.put("turf", turf, entry);
        }
        DEFAULTS.forEach((key, value) -> store.put("setting", key, object("key", key, "value", value)));
        store.put("meta", "seeded", object("id", "seeded"));
    }

    ObjectNode settings() {
        ObjectNode result = object();
        DEFAULTS.forEach(result::put);
        for (ObjectNode setting : store.list("setting")) result.set(setting.path("key").asText(), setting.path("value"));
        return result;
    }

    ObjectNode updateSetting(ObjectNode actor, String key, ObjectNode input) {
        int max = switch (key) {
            case "dailyLimit" -> 1;
            case "bookingWindowDays" -> 90;
            case "bookingClosesMinutesBeforeStart" -> 1440;
            default -> throw ApiError.invalid("Unknown setting.");
        };
        int value = integer(input, "value", key.equals("dailyLimit") ? 1 : 0, max);
        ObjectNode old = store.find("setting", key);
        ObjectNode updated = object("key", key, "value", value);
        store.put("setting", key, updated);
        activity.audit(actor, "update_setting", "setting", key, old, updated, null);
        return updated;
    }

    List<ObjectNode> slots(String turf, Integer weekday) {
        if (weekday != null && (weekday < 0 || weekday > 6)) {
            throw ApiError.invalidField("weekday", "Weekday must be 0 through 6.");
        }
        return store.list("slot").stream().filter(slot -> is(slot, "turfId", turf))
            .filter(slot -> weekday == null || (slot.path("weekday").asInt() == weekday && slot.path("enabled").asBoolean()))
            .sorted(Comparator.comparingInt(slot -> slot.path("order").asInt())).toList();
    }

    ObjectNode saveTurf(ObjectNode actor, String id, ObjectNode input) {
        ObjectNode old = id == null ? null : requiredRecord("turf", id);
        String key = id == null ? id() : id;
        ObjectNode updated = old == null ? object("id", key, "createdAt", activity.now()) : old.deepCopy();
        merge(updated, input, TURF_FIELDS);
        required(updated, "name");
        requireArray(updated, "sports", true);
        requireArray(updated, "openDays", false);
        if (updated.has("amenities")) requireArray(updated, "amenities", true);
        requireEnabled(updated);
        updated.put("updatedAt", activity.now());
        store.put("turf", key, updated);
        activity.audit(actor, old == null ? "create_turf" : "update_turf", "turf", key, old, updated, null);
        return updated;
    }

    void deleteTurf(ObjectNode actor, String id) {
        ObjectNode turf = requiredRecord("turf", id);
        if (store.list("booking").stream().anyMatch(booking -> is(booking, "turfId", id))) {
            throw ApiError.conflict("TURF_HAS_HISTORY", "This turf has booking history. Disable it instead.");
        }
        for (ObjectNode slot : slots(id, null)) store.remove("slot", slot.path("id").asText());
        for (ObjectNode block : store.list("block")) {
            if (is(block, "turfId", id)) store.remove("block", block.path("id").asText());
        }
        store.remove("turf", id);
        activity.audit(actor, "delete_turf", "turf", id, turf, null, null);
    }

    ObjectNode saveSlot(ObjectNode actor, String id, ObjectNode input) {
        ObjectNode old = id == null ? null : requiredRecord("slot", id);
        String key = id == null ? id() : id;
        ObjectNode updated = old == null ? object("id", key) : old.deepCopy();
        merge(updated, input, SLOT_FIELDS);
        String turf = required(updated, "turfId");
        requiredRecord("turf", turf);
        int weekday = integer(updated, "weekday", 0, 6);
        integer(updated, "order", 0, 10000);
        requireEnabled(updated);
        LocalTime start = time(required(updated, "startTime"));
        LocalTime end = time(required(updated, "endTime"));
        if (!start.isBefore(end)) throw ApiError.invalid("End time must be after start time.");
        if (updated.path("enabled").asBoolean()) {
            for (ObjectNode other : slots(turf, weekday)) {
                if (!is(other, "id", key) && start.isBefore(time(other.path("endTime").asText()))
                    && end.isAfter(time(other.path("startTime").asText()))) {
                    throw ApiError.conflict("SLOT_OVERLAP", "This timing overlaps another enabled slot.");
                }
            }
        }
        store.put("slot", key, updated);
        activity.audit(actor, old == null ? "create_slot" : "update_slot", "slot", key, old, updated, null);
        return updated;
    }

    void deleteSlot(ObjectNode actor, String id) {
        ObjectNode slot = requiredRecord("slot", id);
        store.remove("slot", id);
        activity.audit(actor, "delete_slot", "slot", id, slot, null, null);
    }

    ObjectNode requiredRecord(String kind, String id) {
        ObjectNode entry = store.find(kind, id);
        if (entry == null) throw ApiError.missing(kind + " not found.");
        return entry;
    }

    static LocalTime time(String text) {
        try {
            if (!text.matches("[0-9]{2}:[0-9]{2}")) throw ApiError.invalid("Use HH:mm for slot times.");
            return LocalTime.parse(text);
        } catch (DateTimeParseException error) {
            throw ApiError.invalid("Enter a valid slot time.");
        }
    }

    private void merge(ObjectNode target, ObjectNode patch, List<String> allowed) {
        patch.fields().forEachRemaining(field -> {
            if (!allowed.contains(field.getKey())) throw ApiError.invalid("The " + field.getKey() + " field cannot be edited.");
            if (field.getValue().isNull()) target.remove(field.getKey());
            else target.set(field.getKey(), field.getValue());
        });
    }

    private void requireArray(ObjectNode body, String field, boolean strings) {
        JsonNode array = body.path(field);
        if (!array.isArray()) throw ApiError.invalid(field + " must be an array.");
        for (JsonNode value : array) {
            boolean valid = strings ? value.isTextual() && !value.asText().isBlank()
                : value.isIntegralNumber() && value.canConvertToInt() && value.intValue() >= 0 && value.intValue() <= 6;
            if (!valid) throw ApiError.invalid("Invalid entry in " + field + ".");
        }
    }

    private void requireEnabled(ObjectNode body) {
        if (!body.path("enabled").isBoolean()) throw ApiError.invalid("Enabled must be a boolean.");
    }
}
