import { useCallback, useState } from "react";
import { Animated, Pressable, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { getApi } from "@/src/services/api";
import { User } from "@/src/types";
import { semesterLabel, yearLabel } from "@/src/academic/standing";
import { colors, radius, shadows, spacing, typography } from "@/src/theme";
import {
  AdminHeader,
  AdminNavBar,
  Avatar,
  Banner,
  Chip,
  EmptyState,
  ErrorState,
  FadeSlideIn,
  Pill,
  Screen,
  SearchField,
  SectionHeader,
  SkeletonCard,
  StatTile,
  usePressScale,
} from "@/src/ui";

type StudentFilter = "all" | "review" | "paused" | "verified";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

function academicLine(student: User): string {
  const year =
    student.academicStatus === "completed"
      ? "Programme completed"
      : student.currentYear && student.currentSemester
        ? `${yearLabel(student.currentYear)} · ${semesterLabel(student.currentSemester)}`
        : "Semester pending verification";
  return student.admissionYear ? `${year} · Admitted ${student.admissionYear}` : year;
}

/**
 * One row of the directory. The whole card is the target so a single tap opens
 * the full profile; status pills carry the two states an administrator scans
 * for (access paused, identity needs review).
 */
function StudentRow({
  student,
  index,
  onPress,
}: {
  student: User;
  index: number;
  onPress: () => void;
}) {
  const { scale, onPressIn, onPressOut } = usePressScale(0.985);
  const pending = student.rollNumberVerified === false;

  return (
    <FadeSlideIn delay={Math.min(index, 8) * 55} offset={12}>
      <AnimatedPressable
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        accessibilityRole="button"
        accessibilityLabel={`${student.name}. Open student profile.`}
        style={{
          backgroundColor: colors.surface,
          borderRadius: radius.lg,
          padding: spacing.md,
          borderWidth: 1,
          borderColor: colors.outlineVariant,
          ...shadows.sm,
          transform: [{ scale }],
        }}
      >
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
            <Avatar name={student.name} size={46} />
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                <Text
                  style={[typography.titleMd, { color: colors.onSurface, flex: 1 }]}
                  numberOfLines={1}
                >
                  {student.name}
                </Text>
                <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceDisabled} />
              </View>
              <Text style={[typography.fine, { color: colors.onSurfaceVariant }]} numberOfLines={1}>
                {student.rollNumber ?? student.studentId ?? "No roll number"}
                {student.programmeName ? ` · ${student.programmeName}` : ""}
              </Text>
              <Text style={[typography.fine, { color: colors.onSurfaceMuted }]} numberOfLines={1}>
                {academicLine(student)}
              </Text>
            </View>
          </View>

          {student.blocked || pending ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.sm }}>
              {student.blocked ? (
                <Pill
                  label="Access paused"
                  tone="danger"
                  icon="pause-circle-outline"
                />
              ) : null}
              {pending ? (
                <Pill label="Roll number needs review" tone="warning" icon="alert-circle-outline" />
              ) : null}
            </View>
          ) : null}
      </AnimatedPressable>
    </FadeSlideIn>
  );
}

export default function AdminStudents() {
  const router = useRouter();
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(admin)/settings");
  };
  const [students, setStudents] = useState<User[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<StudentFilter>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setError("");
      setStudents(await getApi().getStudents());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load students.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const pendingCount = students.filter((student) => student.rollNumberVerified === false).length;
  const pausedCount = students.filter((student) => student.blocked).length;
  const verifiedCount = students.length - pendingCount;

  const matchesQuery = (student: User) => {
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return [
      student.name,
      student.email,
      student.studentId ?? "",
      student.rollNumber ?? "",
      student.department ?? "",
      student.programmeName ?? "",
    ]
      .join(" ")
      .toLowerCase()
      .includes(q);
  };

  const matchesFilter = (student: User) => {
    if (filter === "review") return student.rollNumberVerified === false;
    if (filter === "paused") return !!student.blocked;
    if (filter === "verified") return student.rollNumberVerified !== false && !student.blocked;
    return true;
  };

  const shown = students.filter((student) => matchesQuery(student) && matchesFilter(student));
  const hasFilters = !!query.trim() || filter !== "all";

  const clearFilters = () => {
    setQuery("");
    setFilter("all");
  };

  const FILTERS: { key: StudentFilter; label: string; count: number }[] = [
    { key: "all", label: "All", count: students.length },
    { key: "review", label: "Needs review", count: pendingCount },
    { key: "paused", label: "Paused", count: pausedCount },
    { key: "verified", label: "Verified", count: verifiedCount },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Screen
        header={
          <AdminHeader
            title="Students"
            eyebrow="STUDENT ACCESS"
            subtitle={`${students.length} registered · ${pendingCount} pending verification · ${pausedCount} paused`}
            onBack={goBack}
          />
        }
        padded
      >
        <View style={{ paddingTop: spacing.lg, gap: spacing.md }}>
          {error ? <Banner tone="error" message={error} /> : null}

          {!loading && students.length > 0 ? (
            <FadeSlideIn offset={10}>
              <View style={{ flexDirection: "row", gap: spacing.sm }}>
                <StatTile icon="people-outline" value={students.length} label="Registered" note="Student accounts" />
                <StatTile
                  icon="shield-outline"
                  value={pendingCount}
                  label="Needs review"
                  note="Roll number check"
                />
                <StatTile
                  icon="pause-circle-outline"
                  value={pausedCount}
                  label="Paused"
                  note="Booking access off"
                />
              </View>
            </FadeSlideIn>
          ) : null}

          <FadeSlideIn delay={50} offset={10}>
            <View style={{ gap: spacing.sm }}>
              <SearchField
                value={query}
                onChangeText={setQuery}
                placeholder="Search name, roll number, department"
                accessibilityLabel="Search students"
              />
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {FILTERS.map((item) => (
                  <Chip
                    key={item.key}
                    label={`${item.label} ${item.count}`}
                    selected={filter === item.key}
                    onPress={() => setFilter(item.key)}
                  />
                ))}
              </View>
            </View>
          </FadeSlideIn>

          {loading ? (
            <>
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </>
          ) : error && students.length === 0 ? (
            <ErrorState title="Students unavailable" message={error} onRetry={() => void load()} />
          ) : shown.length === 0 ? (
            <EmptyState
              icon="people-outline"
              title="No matching students"
              body="Try a different name, roll number, department or email."
              actionLabel={hasFilters ? "Clear filters" : undefined}
              onAction={hasFilters ? clearFilters : undefined}
            />
          ) : (
            <>
              <SectionHeader
                title="Registered Students"
                caption={`${shown.length} shown · tap a student to open their profile`}
              />
              <View style={{ gap: spacing.sm }}>
                {shown.map((student, index) => (
                  <StudentRow
                    key={student.id}
                    student={student}
                    index={index}
                    onPress={() =>
                      router.push({
                        pathname: "/(admin)/student/[id]",
                        params: { id: student.id },
                      })
                    }
                  />
                ))}
              </View>
            </>
          )}
        </View>
      </Screen>

      <AdminNavBar active="more" />
    </View>
  );
}
