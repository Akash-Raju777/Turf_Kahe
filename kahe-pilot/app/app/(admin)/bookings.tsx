import React, { useCallback, useState } from "react";
import { FlatList, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { getApi } from "@/src/services/api";
import { ACTIVE_STATUSES, getTodayKolkata } from "@/src/rules";
import { kolkataDateTime, addDaysKolkata } from "@/src/utils/date";
import { DEPARTMENTS } from "@/src/academic/catalogue";
import { Booking, Turf } from "@/src/types";
import { colors, radius, spacing, typography } from "@/src/theme";
import {
  AdminBookingRow,
  AdminHeader,
  AdminNavBar,
  AppButton,
  Card,
  Chip,
  Divider,
  EmptyState,
  ErrorState,
  FadeSlideIn,
  IconButton,
  Pill,
  SearchField,
  SectionHeader,
  SkeletonCard,
  formatDateLong,
  formatDayNumber,
  formatWeekday,
  slotRange,
} from "@/src/ui";

type StatusFilter = "all" | "upcoming" | "completed" | "cancelled";

const STATUS_FILTERS: { key: StatusFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "upcoming", label: "Upcoming" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
];

/**
 * Amazon-style collapsible filter section with a clean header and expandable content.
 * Memoized to prevent unnecessary re-renders and improve performance.
 */
const FilterSection = React.memo(function FilterSection({
  title,
  expanded,
  onToggle,
  children,
}: {
  title: string;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <View>
      <Pressable
        onPress={onToggle}
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingVertical: spacing.md,
        }}
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${expanded ? "Collapse" : "Expand"}`}
      >
        <Text style={[typography.titleMd, { color: colors.onSurface }]}>{title}</Text>
        <Ionicons
          name={expanded ? "chevron-up" : "chevron-down"}
          size={20}
          color={colors.onSurfaceMuted}
        />
      </Pressable>
      {expanded ? (
        <View style={{ paddingBottom: spacing.md }}>{children}</View>
      ) : null}
    </View>
  );
});

/**
 * Admin Bookings — all student bookings with Today's Schedule, search, and
 * Amazon-style categorized filters (date/status/turf/sport/department).
 */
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
  const [departmentId, setDepartmentId] = useState("all");
  const [filterOpen, setFilterOpen] = useState(false);

  // Filter section expansion state - reset when sheet closes
  const [dateExpanded, setDateExpanded] = useState(true);
  const [statusExpanded, setStatusExpanded] = useState(false);
  const [turfExpanded, setTurfExpanded] = useState(false);
  const [sportExpanded, setSportExpanded] = useState(false);
  const [departmentExpanded, setDepartmentExpanded] = useState(false);

  // Reset expansion state when filter sheet closes
  const closeFilterSheet = useCallback(() => {
    setFilterOpen(false);
    // Reset after animation completes
    setTimeout(() => {
      setDateExpanded(true);
      setStatusExpanded(false);
      setTurfExpanded(false);
      setSportExpanded(false);
      setDepartmentExpanded(false);
    }, 300);
  }, []);

  // Memoized toggle functions to prevent re-renders
  const toggleDate = useCallback(() => setDateExpanded((prev) => !prev), []);
  const toggleStatus = useCallback(() => setStatusExpanded((prev) => !prev), []);
  const toggleTurf = useCallback(() => setTurfExpanded((prev) => !prev), []);
  const toggleSport = useCallback(() => setSportExpanded((prev) => !prev), []);
  const toggleDepartment = useCallback(() => setDepartmentExpanded((prev) => !prev), []);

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
  const [now] = useState(() => Date.now());
  const isPast = (booking: Booking) => kolkataDateTime(booking.date, booking.slotEnd).getTime() < now;

  const shown = items
    .filter((booking) => {
      if (date !== "all" && booking.date !== date) return false;
      if (turfId !== "all" && booking.turfId !== turfId) return false;
      if (sport !== "all" && booking.sport !== sport) return false;
      if (departmentId !== "all" && booking.studentDepartmentId !== departmentId) return false;
      if (status === "upcoming" && booking.status !== "confirmed") return false;
      if (status === "upcoming" && isPast(booking)) return false;
      if (
        status === "completed" &&
        booking.status !== "completed" &&
        !(booking.status === "confirmed" && isPast(booking))
      )
        return false;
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

  const hasFilters =
    !!query.trim() ||
    date !== "all" ||
    status !== "all" ||
    turfId !== "all" ||
    sport !== "all" ||
    departmentId !== "all";

  const clearFilters = () => {
    setQuery("");
    setDate("all");
    setStatus("all");
    setTurfId("all");
    setSport("all");
    setDepartmentId("all");
  };

  const activeFilterCount = [
    date !== "all",
    status !== "all",
    turfId !== "all",
    sport !== "all",
    departmentId !== "all",
  ].filter(Boolean).length;

  // Today's Schedule
  const today = getTodayKolkata();
  const todaysBookings = items.filter((booking) => booking.date === today && ACTIVE_STATUSES.includes(booking.status));
  const schedule = [...todaysBookings].sort((a, b) => a.slotStart.localeCompare(b.slotStart)).slice(0, 8);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <AdminHeader
        title="Bookings"
        subtitle={
          loading
            ? "Loading booking records…"
            : `${shown.length} ${shown.length === 1 ? "booking" : "bookings"}${date !== "all" ? ` · ${formatDateLong(date)}` : ""}`
        }
        right={
          <IconButton
            name="refresh"
            tone="dark"
            accessibilityLabel="Refresh bookings"
            onPress={() => void load()}
          />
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
            <View style={{ gap: spacing.lg }}>
              {/* Today's Schedule ----------------------------------- */}
              {!loading && todaysBookings.length > 0 ? (
                <FadeSlideIn offset={10}>
                  <Card flat style={{ gap: spacing.md }}>
                    <SectionHeader
                      title="Today's Schedule"
                      caption={`${todaysBookings.length} active booking${todaysBookings.length === 1 ? "" : "s"} · ${formatDateLong(today)}`}
                      style={{ marginBottom: 0 }}
                    />
                    <View style={{ gap: spacing.sm }}>
                      {schedule.map((booking) => {
                        const dept = DEPARTMENTS.find((d) => d.id === booking.studentDepartmentId);
                        return (
                          <Pressable
                            key={booking.id}
                            onPress={() =>
                              router.push({ pathname: "/(admin)/admin-booking/[id]", params: { id: booking.id } })
                            }
                            style={{
                              backgroundColor: colors.surface,
                              borderRadius: radius.md,
                              padding: spacing.md,
                              borderWidth: 1,
                              borderColor: colors.outlineVariant,
                              gap: 6,
                            }}
                            accessibilityRole="button"
                            accessibilityLabel={`${booking.studentName} · ${booking.turfName} · ${slotRange(booking.slotStart, booking.slotEnd)}`}
                          >
                            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                              <View
                                style={{
                                  backgroundColor: colors.primaryAccent,
                                  width: 4,
                                  height: 32,
                                  borderRadius: 2,
                                }}
                              />
                              <View style={{ flex: 1, minWidth: 0 }}>
                                <Text
                                  style={[typography.titleMd, { color: colors.onSurface }]}
                                  numberOfLines={1}
                                >
                                  {booking.studentName}
                                </Text>
                                <Text
                                  style={[typography.fine, { color: colors.onSurfaceVariant }]}
                                  numberOfLines={1}
                                >
                                  {booking.turfName} · {booking.sport} · {slotRange(booking.slotStart, booking.slotEnd)}
                                </Text>
                              </View>
                              {dept ? (
                                <Pill
                                  label={dept.name}
                                  tone="neutral"
                                  icon="business-outline"
                                />
                              ) : null}
                            </View>
                          </Pressable>
                        );
                      })}
                    </View>
                    {todaysBookings.length > 8 ? (
                      <Text style={[typography.fine, { color: colors.onSurfaceMuted }]}>
                        + {todaysBookings.length - 8} more booking{todaysBookings.length - 8 === 1 ? "" : "s"} today
                      </Text>
                    ) : null}
                  </Card>
                </FadeSlideIn>
              ) : null}

              {/* Search + Filter button ---------------------------- */}
              <FadeSlideIn delay={todaysBookings.length > 0 ? 60 : 0} offset={10}>
                <View style={{ flexDirection: "row", gap: spacing.sm }}>
                  <View style={{ flex: 1 }}>
                    <SearchField
                      value={query}
                      onChangeText={setQuery}
                      placeholder="Search student, turf, sport or ID"
                      accessibilityLabel="Search bookings"
                    />
                  </View>
                  <Pressable
                    onPress={() => setFilterOpen(true)}
                    style={{
                      minHeight: 48,
                      paddingHorizontal: spacing.md,
                      backgroundColor: activeFilterCount > 0 ? colors.primaryDeep : colors.surfaceContainerLow,
                      borderRadius: radius.md,
                      borderWidth: 1,
                      borderColor: activeFilterCount > 0 ? colors.primaryDeep : colors.outline,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Filters${activeFilterCount > 0 ? `, ${activeFilterCount} active` : ""}`}
                  >
                    <Ionicons
                      name="funnel-outline"
                      size={18}
                      color={activeFilterCount > 0 ? colors.onPrimary : colors.onSurface}
                    />
                    {activeFilterCount > 0 ? (
                      <View
                        style={{
                          backgroundColor: colors.onPrimary,
                          borderRadius: 10,
                          minWidth: 20,
                          height: 20,
                          alignItems: "center",
                          justifyContent: "center",
                          paddingHorizontal: 6,
                        }}
                      >
                        <Text style={[typography.labelSm, { color: colors.primaryDeep, fontSize: 11 }]}>
                          {activeFilterCount}
                        </Text>
                      </View>
                    ) : null}
                  </Pressable>
                </View>
              </FadeSlideIn>

              {error ? (
                <Text style={[typography.fine, { color: colors.error }]}>{error}</Text>
              ) : null}
            </View>
          }
          renderItem={({ item, index }) => (
            <FadeSlideIn delay={Math.min(index, 8) * 45} offset={10}>
              <AdminBookingRow
                booking={item}
                onPress={() => router.push({ pathname: "/(admin)/admin-booking/[id]", params: { id: item.id } })}
              />
            </FadeSlideIn>
          )}
          ListEmptyComponent={
            <EmptyState
              icon="search-outline"
              title={hasFilters ? "No matching bookings" : "No bookings yet"}
              body={
                hasFilters
                  ? "Try another date, turf, status, sport or department, or clear the filters."
                  : "Student bookings will appear here."
              }
              actionLabel={hasFilters ? "Clear filters" : undefined}
              onAction={hasFilters ? clearFilters : undefined}
            />
          }
        />
      )}

      <AdminNavBar active="bookings" />

      {/* Amazon-Style Filter Sheet ----------------------------- */}
      <Modal
        visible={filterOpen}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={closeFilterSheet}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: colors.overlay,
            justifyContent: "flex-end",
          }}
        >
          <Pressable
            style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}
            onPress={closeFilterSheet}
            accessibilityRole="button"
            accessibilityLabel="Close filters"
          />
          <View
            style={{
              backgroundColor: colors.background,
              borderTopLeftRadius: radius.xxl,
              borderTopRightRadius: radius.xxl,
              maxHeight: "85%",
            }}
            accessibilityViewIsModal
          >
            {/* Header */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                padding: spacing.lg,
                borderBottomWidth: 1,
                borderBottomColor: colors.outlineVariant,
              }}
            >
              <View>
                <Text style={[typography.headlineMd, { color: colors.onSurface }]}>Filters</Text>
                {activeFilterCount > 0 ? (
                  <Text style={[typography.fine, { color: colors.onSurfaceMuted, marginTop: 2 }]}>
                    {activeFilterCount} filter{activeFilterCount === 1 ? "" : "s"} applied
                  </Text>
                ) : null}
              </View>
              <IconButton name="close" onPress={closeFilterSheet} accessibilityLabel="Close filters" />
            </View>

            {/* Scrollable filter sections */}
            <ScrollView
              contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.lg }}
              showsVerticalScrollIndicator={false}
              removeClippedSubviews={true}
              keyboardShouldPersistTaps="handled"
            >
              {/* Date ---------------------------------------- */}
              <FilterSection title="Date" expanded={dateExpanded} onToggle={toggleDate}>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  <Chip label="All dates" selected={date === "all"} onPress={() => setDate("all")} />
                  {dates.map((value) => (
                    <Chip
                      key={value}
                      label={`${formatWeekday(value)} ${formatDayNumber(value)}`}
                      selected={date === value}
                      onPress={() => setDate(value)}
                    />
                  ))}
                </View>
              </FilterSection>

              <Divider />

              {/* Status -------------------------------------- */}
              <FilterSection title="Status" expanded={statusExpanded} onToggle={toggleStatus}>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {STATUS_FILTERS.map((item) => (
                    <Chip
                      key={item.key}
                      label={item.label}
                      selected={status === item.key}
                      onPress={() => setStatus(item.key)}
                    />
                  ))}
                </View>
              </FilterSection>

              <Divider />

              {/* Turf ---------------------------------------- */}
              <FilterSection title="Turf" expanded={turfExpanded} onToggle={toggleTurf}>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  <Chip label="All turfs" selected={turfId === "all"} onPress={() => setTurfId("all")} />
                  {turfs.map((turf) => (
                    <Chip
                      key={turf.id}
                      label={turf.name}
                      selected={turfId === turf.id}
                      onPress={() => setTurfId(turf.id)}
                    />
                  ))}
                </View>
              </FilterSection>

              <Divider />

              {/* Sport --------------------------------------- */}
              <FilterSection title="Sport" expanded={sportExpanded} onToggle={toggleSport}>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  <Chip label="All sports" selected={sport === "all"} onPress={() => setSport("all")} />
                  {sports.map((sportName) => (
                    <Chip
                      key={sportName}
                      label={sportName}
                      selected={sport === sportName}
                      onPress={() => setSport(sportName)}
                    />
                  ))}
                </View>
              </FilterSection>

              <Divider />

              {/* Department ---------------------------------- */}
              <FilterSection
                title="Department"
                expanded={departmentExpanded}
                onToggle={toggleDepartment}
              >
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  <Chip
                    label="All departments"
                    selected={departmentId === "all"}
                    onPress={() => setDepartmentId("all")}
                  />
                  {DEPARTMENTS.map((dept) => (
                    <Chip
                      key={dept.id}
                      label={dept.name}
                      selected={departmentId === dept.id}
                      onPress={() => setDepartmentId(dept.id)}
                    />
                  ))}
                </View>
              </FilterSection>
            </ScrollView>

            {/* Footer buttons */}
            <View
              style={{
                flexDirection: "row",
                gap: spacing.sm,
                padding: spacing.lg,
                borderTopWidth: 1,
                borderTopColor: colors.outlineVariant,
              }}
            >
              <AppButton
                label="Clear All"
                variant="outline"
                onPress={() => {
                  clearFilters();
                  closeFilterSheet();
                }}
                style={{ flex: 1 }}
              />
              <AppButton
                label="Apply Filters"
                onPress={closeFilterSheet}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
