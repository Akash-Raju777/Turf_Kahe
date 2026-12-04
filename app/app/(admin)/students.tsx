import { useCallback, useState } from "react";
import { Modal, Pressable, Text, TextInput, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { getApi } from "@/src/services/api";
import { User } from "@/src/types";
import {
  semesterLabel,
  semesterOptionsForYear,
  yearLabel,
  yearOptionsForDuration,
} from "@/src/academic/standing";
import { colors, radius, spacing, typography } from "@/src/theme";
import {
  AdminHeader,
  AdminNavBar,
  AppButton,
  Avatar,
  Banner,
  Card,
  Chip,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FadeSlideIn,
  Pill,
  Screen,
  SearchField,
  SectionHeader,
  SkeletonCard,
} from "@/src/ui";

function academicLine(student: User): string {
  const year =
    student.academicStatus === "completed"
      ? "Programme completed"
      : student.currentYear && student.currentSemester
        ? `${yearLabel(student.currentYear)} · ${semesterLabel(student.currentSemester)}`
        : "Semester pending verification";
  return student.admissionYear ? `${year} · Admitted ${student.admissionYear}` : year;
}

export default function AdminStudents() {
  const router = useRouter();
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(admin)/settings");
  };
  const [students, setStudents] = useState<User[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [blockTarget, setBlockTarget] = useState<User | null>(null);
  const [unblockTarget, setUnblockTarget] = useState<User | null>(null);
  const [verifyTarget, setVerifyTarget] = useState<User | null>(null);
  const [flagTarget, setFlagTarget] = useState<User | null>(null);
  const [academicTarget, setAcademicTarget] = useState<User | null>(null);
  const [academicYear, setAcademicYear] = useState(1);
  const [academicSemester, setAcademicSemester] = useState(1);
  const [academicReason, setAcademicReason] = useState("");
  const [academicError, setAcademicError] = useState("");
  const [working, setWorking] = useState(false);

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

  const shown = students.filter((student) => {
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
  });

  const pendingCount = students.filter((student) => student.rollNumberVerified === false).length;

  const blockStudent = async (reason: string) => {
    if (!blockTarget) return;
    setWorking(true);
    try {
      await getApi().blockStudent(blockTarget.id, reason);
      setNotice(`${blockTarget.name}'s booking access is paused.`);
      setBlockTarget(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not block this student.");
      setBlockTarget(null);
    } finally {
      setWorking(false);
    }
  };

  const unblockStudent = async () => {
    if (!unblockTarget) return;
    setWorking(true);
    try {
      await getApi().unblockStudent(unblockTarget.id);
      setNotice(`${unblockTarget.name} can book turfs again.`);
      setUnblockTarget(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not restore this student.");
      setUnblockTarget(null);
    } finally {
      setWorking(false);
    }
  };

  const verifyStudent = async () => {
    if (!verifyTarget) return;
    setWorking(true);
    try {
      await getApi().adminVerifyStudent(verifyTarget.id, "Identity details checked by the sports office");
      setNotice(`${verifyTarget.name}'s details are verified.`);
      setVerifyTarget(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not verify this student.");
      setVerifyTarget(null);
    } finally {
      setWorking(false);
    }
  };

  const flagStudent = async (reason: string) => {
    if (!flagTarget) return;
    setWorking(true);
    try {
      await getApi().adminFlagStudent(flagTarget.id, reason);
      setNotice(`${flagTarget.name}'s roll number is flagged for correction.`);
      setFlagTarget(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not flag this student.");
      setFlagTarget(null);
    } finally {
      setWorking(false);
    }
  };

  const openAcademic = (student: User) => {
    setAcademicTarget(student);
    setAcademicYear(student.currentYear ?? 1);
    setAcademicSemester(student.currentSemester ?? 1);
    setAcademicReason("");
    setAcademicError("");
  };

  const saveAcademic = async () => {
    if (!academicTarget) return;
    if (academicReason.trim().length < 3) {
      setAcademicError("Add a short reason for the correction.");
      return;
    }
    setWorking(true);
    setAcademicError("");
    try {
      await getApi().adminSetAcademicRecord(
        academicTarget.id,
        academicYear,
        academicSemester,
        academicReason.trim()
      );
      setNotice(`Academic record updated for ${academicTarget.name}.`);
      setAcademicTarget(null);
      await load();
    } catch (e) {
      setAcademicError(e instanceof Error ? e.message : "Could not update the academic record.");
    } finally {
      setWorking(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surfaceTint }}>
      <Screen
        header={
          <AdminHeader
            title="Students"
            eyebrow="STUDENT ACCESS"
            subtitle={`${students.length} registered · ${pendingCount} pending verification · ${students.filter((s) => s.blocked).length} paused`}
            onBack={goBack}
          />
        }
        padded
      >
        <View style={{ paddingTop: spacing.lg, gap: spacing.md }}>
          <SearchField
            value={query}
            onChangeText={setQuery}
            placeholder="Search name, roll number, department"
            accessibilityLabel="Search students"
          />

          {notice ? <Banner tone="success" message={notice} /> : null}
          {error ? <Banner tone="error" message={error} /> : null}

          {loading ? (
            <>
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
            />
          ) : (
            <>
              <SectionHeader title="Registered Students" caption="Verify identity details or pause booking access" />
              {shown.map((student, index) => (
                <FadeSlideIn key={student.id} delay={Math.min(index, 8) * 55} offset={12}>
                <Card flat style={{ padding: spacing.md, gap: spacing.sm }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
                    <Avatar name={student.name} size={42} />
                    <View style={{ flex: 1 }}>
                      <Text style={[typography.titleMd, { color: colors.onSurface }]} numberOfLines={1}>
                        {student.name}
                      </Text>
                      <Text style={[typography.fine, { color: colors.onSurfaceMuted }]} numberOfLines={1}>
                        {student.rollNumber ?? student.studentId ?? "No roll number"}
                        {student.rollNumberVerified === false ? " · needs review" : ""}
                      </Text>
                    </View>
                    <Pill
                      label={student.blocked ? "Paused" : "Active"}
                      tone={student.blocked ? "danger" : "success"}
                    />
                  </View>

                  <View style={{ gap: 2 }}>
                    <Text style={[typography.bodySm, { color: colors.onSurface }]} numberOfLines={1}>
                      {student.programmeName ?? student.department ?? "Programme not set"}
                    </Text>
                    <Text style={[typography.fine, { color: colors.onSurfaceMuted }]} numberOfLines={1}>
                      {academicLine(student)}
                    </Text>
                    <Text style={[typography.fine, { color: colors.onSurfaceMuted }]} numberOfLines={1}>
                      {student.email}
                    </Text>
                  </View>

                  {student.blocked && student.blockReason ? (
                    <Text style={[typography.fine, { color: colors.error }]}>
                      Reason: {student.blockReason}
                      {student.blockUntil ? ` · until ${student.blockUntil}` : ""}
                    </Text>
                  ) : null}

                  {student.verificationNote ? (
                    <Text style={[typography.fine, { color: colors.onSurfaceMuted }]} numberOfLines={2}>
                      Note: {student.verificationNote}
                    </Text>
                  ) : null}

                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.xs }}>
                    {student.rollNumberVerified === false ? (
                      <AppButton
                        label="Verify Details"
                        size="sm"
                        icon="shield-checkmark-outline"
                        editable
                        onPress={() => setVerifyTarget(student)}
                        style={{ flexGrow: 1 }}
                      />
                    ) : (
                      <AppButton
                        label="Flag Roll Number"
                        size="sm"
                        variant="secondary"
                        icon="flag-outline"
                        editable
                        onPress={() => setFlagTarget(student)}
                        style={{ flexGrow: 1 }}
                      />
                    )}
                    <AppButton
                      label="Academic"
                      size="sm"
                      variant="outline"
                      icon="school-outline"
                      editable
                      onPress={() => openAcademic(student)}
                      style={{ flexGrow: 1 }}
                    />
                    <AppButton
                      label={student.blocked ? "Restore Access" : "Pause Access"}
                      size="sm"
                      variant={student.blocked ? "secondary" : "dangerOutline"}
                      editable
                      onPress={() => (student.blocked ? setUnblockTarget(student) : setBlockTarget(student))}
                      style={{ flexGrow: 1 }}
                    />
                  </View>
                </Card>
                </FadeSlideIn>
              ))}
            </>
          )}
        </View>
      </Screen>

      <AdminNavBar active="more" />

      <ConfirmDialog
        visible={!!verifyTarget}
        title="Verify student details?"
        body={
          verifyTarget
            ? `Confirm that ${verifyTarget.name}'s roll number (${verifyTarget.rollNumber ?? "—"}), programme and admission year match the college record.`
            : undefined
        }
        confirmLabel="Verify"
        loading={working}
        onCancel={() => setVerifyTarget(null)}
        onConfirm={() => void verifyStudent()}
      />

      <ConfirmDialog
        visible={!!flagTarget}
        title="Flag this roll number?"
        body={
          flagTarget
            ? `${flagTarget.name} keeps booking access, but the profile is marked for correction and the student is asked to contact the sports office.`
            : undefined
        }
        confirmLabel="Flag Roll Number"
        destructive
        withReason
        reasonLabel="What is wrong?"
        reasonPlaceholder="e.g. Roll number does not match the programme"
        loading={working}
        onCancel={() => setFlagTarget(null)}
        onConfirm={(reason) => void flagStudent(reason)}
      />

      <ConfirmDialog
        visible={!!blockTarget}
        title="Pause booking access?"
        body={
          blockTarget
            ? `${blockTarget.name} can still sign in but will not be able to book a turf. The student is notified with your reason.`
            : undefined
        }
        confirmLabel="Pause Access"
        destructive
        withReason
        reasonLabel="Reason"
        reasonPlaceholder="e.g. Misuse of turf"
        loading={working}
        onCancel={() => setBlockTarget(null)}
        onConfirm={(reason) => void blockStudent(reason)}
      />

      <Modal
        visible={!!academicTarget}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setAcademicTarget(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: colors.overlay,
            justifyContent: "center",
            padding: spacing.page,
          }}
        >
          <Pressable
            style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}
            onPress={() => setAcademicTarget(null)}
            accessibilityRole="button"
            accessibilityLabel="Close dialog"
          />
          <View
            style={{
              backgroundColor: colors.surface,
              borderRadius: radius.xxl,
              padding: spacing.xl,
              gap: spacing.md,
            }}
            accessibilityViewIsModal
          >
            <Text style={[typography.headlineMd, { color: colors.onSurface }]}>
              Correct academic record
            </Text>
            <Text style={[typography.bodySm, { color: colors.onSurfaceMuted }]}>
              {academicTarget
                ? `${academicTarget.name} · ${academicTarget.rollNumber ?? "no roll number"}`
                : ""}
            </Text>

            <Text style={[typography.labelMd, { color: colors.editable }]}>Academic Year</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              {yearOptionsForDuration(academicTarget?.programmeDurationYears ?? 4).map((year) => (
                <Chip
                  key={year}
                  label={yearLabel(year)}
                  selected={academicYear === year}
                  editable
                  onPress={() => {
                    setAcademicYear(year);
                    const options = semesterOptionsForYear(year);
                    if (!options.includes(academicSemester)) setAcademicSemester(options[0]);
                  }}
                />
              ))}
            </View>

            <Text style={[typography.labelMd, { color: colors.editable }]}>Semester</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              {semesterOptionsForYear(academicYear).map((semester) => (
                <Chip
                  key={semester}
                  label={semesterLabel(semester)}
                  selected={academicSemester === semester}
                  editable
                  onPress={() => setAcademicSemester(semester)}
                />
              ))}
            </View>

            <TextInput
              value={academicReason}
              onChangeText={setAcademicReason}
              placeholder="Reason (kept in the audit log)"
              placeholderTextColor={colors.onSurfaceDisabled}
              multiline
              accessibilityLabel="Reason for correction"
              style={[
                typography.bodyMd,
                {
                  minHeight: 64,
                  textAlignVertical: "top",
                  borderWidth: 1.5,
                  borderColor: colors.editable,
                  borderRadius: radius.md,
                  padding: spacing.md,
                  color: colors.onSurface,
                  backgroundColor: colors.editableSoft,
                },
              ]}
            />

            {academicError ? (
              <Text style={[typography.fine, { color: colors.primaryDeep }]}>{academicError}</Text>
            ) : null}

            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <AppButton
                label="Cancel"
                variant="outline"
                onPress={() => setAcademicTarget(null)}
                style={{ flex: 1 }}
                disabled={working}
              />
              <AppButton
                label="Save Record"
                onPress={() => void saveAcademic()}
                loading={working}
                editable
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      <ConfirmDialog
        visible={!!unblockTarget}
        title="Restore booking access?"
        body={
          unblockTarget
            ? `${unblockTarget.name} will be able to book campus turfs again immediately.`
            : undefined
        }
        confirmLabel="Restore Access"
        loading={working}
        onCancel={() => setUnblockTarget(null)}
        onConfirm={() => void unblockStudent()}
      />
    </View>
  );
}
