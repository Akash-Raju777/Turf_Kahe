import { useCallback, useState, type ReactNode } from "react";
import { FlatList, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { getApi } from "@/src/services/api";
import { getTodayKolkata } from "@/src/rules";
import { kolkataDateTime, addDaysKolkata } from "@/src/utils/date";
import { Booking, Turf } from "@/src/types";
import { colors, spacing, typography } from "@/src/theme";
import {
  AdminBookingRow,
  AdminHeader,
  AdminNavBar,
  Chip,
  EmptyState,
  ErrorState,
  FadeSlideIn,
  SearchField,
  SkeletonCard,
  formatDateLong,
  formatDayNumber,
  formatWeekday,
} from "@/src/ui";

type StatusFilter = "all" | "upcoming" | "completed" | "cancelled";

const STATUS_FILTERS: { key: StatusFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "upcoming", label: "Upcoming" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
];

function FilterRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={[typography.labelSm, { color: colors.onSurfaceMuted, textTransform: "uppercase" }]}>{label}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{children}</View>
    </View>
  );
}

export default function AdminBookings() {
  const router = useRouter();
  const [items, setItems] = useState<Booking[]>([]);
  const [turfs, setTurfs] = useState<Turf[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [date, setDate] = useState("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [turfId, setTurfId] = useState("all");
  const [sport, setSport] = useState("all");

  const load = useCallback(async () => {
    try {
      setError("");
      const [bookings, turfList] = await Promise.all([getApi().getAllBookings(), getApi().getTurfs()]);
      setItems(bookings);
      setTurfs(turfList);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load bookings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const dates = Array.from({ length: 7 }, (_, index) => addDaysKolkata(getTodayKolkata(), index));
  const sports = Array.from(new Set(turfs.flatMap((turf) => turf.sports)));
  const isPast = (booking: Booking) =>
    kolkataDateTime(booking.date, booking.slotEnd).getTime() < Date.now();

  const shown = items
    .filter((booking) => {
      if (date !== "all" && booking.date !== date) return false;
      if (turfId !== "all" && booking.turfId !== turfId) return false;
      if (sport !== "all" && booking.sport !== sport) return false;
      if (status === "upcoming" && booking.status !== "confirmed") return false;
      if (status === "upcoming" && isPast(booking)) return false;
      if (status === "completed" && booking.status !== "completed" && !(booking.status === "confirmed" && isPast(booking))) return false;
      if (status === "cancelled" && booking.status !== "cancelled" && booking.status !== "cancelled_by_admin")
        return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        const haystack = [booking.id, booking.studentName, booking.studentEmail, booking.turfName ?? "", booking.sport]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => `${b.date}${b.slotStart}`.localeCompare(`${a.date}${a.slotStart}`));

  const hasFilters = !!query.trim() || date !== "all" || status !== "all" || turfId !== "all" || sport !== "all";

  const clearFilters = () => {
    setQuery("");
    setDate("all");
    setStatus("all");
    setTurfId("all");
    setSport("all");
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surfaceTint }}>
      <AdminHeader
        title="Bookings"
        subtitle={
          loading
            ? "Loading booking records…"
            : `${shown.length} ${shown.length === 1 ? "booking" : "bookings"} · ${
                date === "all" ? "All dates" : formatDateLong(date)
              }`
        }
      />

      {loading ? (
        <View style={{ padding: spacing.page, gap: spacing.md }}>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </View>
      ) : error && items.length === 0 ? (
        <ErrorState title="Bookings unavailable" message={error} onRetry={() => void load()} />
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{
            padding: spacing.page,
            paddingBottom: spacing.xxxl,
            gap: spacing.md,
          }}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <FadeSlideIn offset={10}>
              <View style={{ gap: spacing.md, marginBottom: spacing.sm }}>
              <SearchField
                value={query}
                onChangeText={setQuery}
                placeholder="Search student, turf, sport or booking ID"
                accessibilityLabel="Search bookings"
              />

              <FilterRow label="Date">
                <Chip label="All dates" selected={date === "all"} onPress={() => setDate("all")} />
                {dates.map((value) => (
                  <Chip
                    key={value}
                    label={`${formatWeekday(value)} ${formatDayNumber(value)}`}
                    selected={date === value}
                    onPress={() => setDate(value)}
                  />
                ))}
              </FilterRow>

              <FilterRow label="Status">
                {STATUS_FILTERS.map((item) => (
                  <Chip
                    key={item.key}
                    label={item.label}
                    selected={status === item.key}
                    onPress={() => setStatus(item.key)}
                  />
                ))}
              </FilterRow>

              <FilterRow label="Turf">
                <Chip label="All turfs" selected={turfId === "all"} onPress={() => setTurfId("all")} />
                {turfs.map((turf) => (
                  <Chip
                    key={turf.id}
                    label={turf.name}
                    selected={turfId === turf.id}
                    onPress={() => setTurfId(turf.id)}
                  />
                ))}
              </FilterRow>

              <FilterRow label="Sport">
                <Chip label="All sports" selected={sport === "all"} onPress={() => setSport("all")} />
                {sports.map((sportName) => (
                  <Chip
                    key={sportName}
                    label={sportName}
                    selected={sport === sportName}
                    onPress={() => setSport(sportName)}
                  />
                ))}
              </FilterRow>

              {error ? <Text style={[typography.fine, { color: colors.error }]}>{error}</Text> : null}
              </View>
            </FadeSlideIn>
          }
          renderItem={({ item, index }) => (
            <FadeSlideIn delay={Math.min(index, 8) * 45} offset={10}>
              <AdminBookingRow
                booking={item}
                onPress={() =>
                  router.push({ pathname: "/(admin)/admin-booking/[id]", params: { id: item.id } })
                }
              />
            </FadeSlideIn>
          )}
          ListEmptyComponent={
            <EmptyState
              icon="search-outline"
              title={hasFilters ? "No matching bookings" : "No bookings yet"}
              body={hasFilters ? "Try another date, turf or status, or clear the filters." : "Student bookings will appear here."}
              actionLabel={hasFilters ? "Clear filters" : undefined}
              onAction={hasFilters ? clearFilters : undefined}
            />
          }
        />
      )}

      <AdminNavBar active="bookings" />
    </View>
  );
}
