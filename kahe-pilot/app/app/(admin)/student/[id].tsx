import React, { useCallback, useState } from "react";
import { Modal, Pressable, Text, TextInput, View } from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { getApi } from "@/src/services/api";
import { Booking, User } from "@/src/types";
import { departmentName, programmeName } from "@/src/academic/catalogue";
import {
  semesterLabel,
  semesterOptionsForYear,
  yearLabel,
  yearOptionsForDuration,
  programmeDuration,
} from "@/src/academic/standing";
import { kolkataDateTime } from "@/src/utils/date";
import { colors, radius, spacing, typography } from "@/src/theme";
import {
  AdminBookingRow,
  AdminHeader,
  AdminNavBar,
  AppButton,
  Avatar,
  Banner,
  Card,
  Chip,
  ConfirmDialog,
  Divider,
  EmptyState,
  ErrorState,
  FadeSlideIn,
  IconButton,
  InfoRow,
  Pill,
  Screen,
  SectionHeader,
  SkeletonCard,
  StatTile,
  formatDateTime,
  formatDateShort,
} from "@/src/ui";



/**
 * One student, in full: identity, academic record, access state and the
 * complete booking history. Every admin action on a student lives here so the
 * list screen can stay a calm, scannable directory.
 */
export default function AdminStudentProfile() {
  const router = useRouter();
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(admin)/settings");
  };
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === "string" ? params.id : "";

  const [student, setStudent] = useState<User | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [working, setWorking] = useState(false);

  const [blockOpen, setBlockOpen] = useState(false);
  const [unblockOpen, setUnblockOpen] = useState(false);
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [flagOpen, setFlagOpen] = useState(false);

  const [academicOpen, setAcademicOpen] = useState(false);
  const [academicYear, setAcademicYear] = useState(1);
  const [academicSemester, setAcademicSemester] = useState(1);
  const [academicReason, setAcademicReason] = useState("");
  const [academicError, setAcademicError] = useState("");

  const [now] = useState(() => Date.now());

  const load = useCallback(async () => {
    try {
      setError("");
      const [students, history] = await Promise.all([
        getApi().getStudents(),
        getApi().getStudentHistory(id),
      ]);
      const found = students.find((entry) => entry.id === id) ?? null;
      setStudent(found);
      setBookings(history.bookings);
      if (!found) setError("This student account could not be found.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load this student.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const blockStudent = async (reason: string) => {
    if (!student) return;
    setWorking(true);
    try {
      await getApi().blockStudent(student.id, reason);
      setNotice(`${student.name}'s booking access is paused.`);
      setBlockOpen(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not block this student.");
      setBlockOpen(false);
    } finally {
      setWorking(false);
    }
  };

  const unblockStudent = async () => {
    if (!student) return;
    setWorking(true);
    try {
      await getApi().unblockStudent(student.id);
      setNotice(`${student.name} can book turfs again.`);
      setUnblockOpen(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not restore this student.");
      setUnblockOpen(false);
    } finally {
      setWorking(false);
    }
  };

  const verifyStudent = async () => {
    if (!student) return;
    setWorking(true);
    try {
      await getApi().adminVerifyStudent(student.id, "Identity details checked by the sports office");
      setNotice(`${student.name}'s details are verified.`);
      setVerifyOpen(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not verify this student.");
      setVerifyOpen(false);
    } finally {
      setWorking(false);
    }
  };

  const flagStudent = async (reason: string) => {
    if (!student) return;
    setWorking(true);
    try {
      await getApi().adminFlagStudent(student.id, reason);
      setNotice(`${student.name}'s roll number is flagged for correction.`);
      setFlagOpen(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not flag this student.");
      setFlagOpen(false);
    } finally {
      setWorking(false);
    }
  };

  const openAcademic = () => {
    if (!student) return;
    setAcademicYear(student.currentYear ?? 1);
    setAcademicSemester(student.currentSemester ?? 1);
    setAcademicReason("");
    setAcademicError("");
    setAcademicOpen(true);
  };

  const saveAcademic = async () => {
    if (!student) return;
    if (academicReason.trim().length < 3) {
      setAcademicError("Add a short reason for the correction.");
      return;
    }
    setWorking(true);
    setAcademicError("");
    try {
      await getApi().adminSetAcademicRecord(
        student.id,
        academicYear,
        academicSemester,
        academicReason.trim()
      );
      setNotice(`Academic record updated for ${student.name}.`);
      setAcademicOpen(false);
      await load();
    } catch (e) {
      setAcademicError(e instanceof Error ? e.message : "Could not update the academic record.");
    } finally {
      setWorking(false);
    }
  };

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <AdminHeader title="Student Profile" eyebrow="STUDENT ACCESS" onBack={goBack} />
        <View style={{ padding: spacing.page, gap: spacing.md, paddingTop: spacing.xl }}>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </View>
        <AdminNavBar active="more" />
      </View>
    );
  }

  if (!student) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <AdminHeader title="Student Profile" eyebrow="STUDENT ACCESS" onBack={goBack} />
        <ErrorState
          title="Student unavailable"
          message={error || "This student account could not be found."}
          onRetry={() => void load()}
        />
        <AdminNavBar active="more" />
      </View>
    );
  }

  const isUpcoming = (booking: Booking) =>
    booking.status === "confirmed" &&
    kolkataDateTime(booking.date, booking.slotEnd).getTime() >= now;

  const upcoming = bookings.filter(isUpcoming);
  const cancelled = bookings.filter(
    ({ status }) => status === "cancelled" || status === "cancelled_by_admin"
  );
  const history = [...bookings].sort((a, b) => {
    const aUp = isUpcoming(a) ? 0 : 1;
    const bUp = isUpcoming(b) ? 0 : 1;
    if (aUp !== bUp) return aUp - bUp;
    const cmp = `${a.date}${a.slotStart}`.localeCompare(`${b.date}${b.slotStart}`);
    return aUp === 0 ? cmp : -cmp;
  });

  const programmeLabel =
    student.programmeName ?? (student.programmeId ? programmeName(student.programmeId) : "") ?? "";
  const departmentLabel =
    student.department ?? (student.departmentId ? departmentName(student.departmentId) : "") ?? "";
  const pendingVerification = student.rollNumberVerified === false;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Screen
        header={
          <AdminHeader
            title={student.name}
            eyebrow="STUDENT PROFILE"
            subtitle={`${student.rollNumber ?? student.studentId ?? "No roll number"}${
              programmeLabel ? ` · ${programmeLabel}` : ""
            }`}
            onBack={goBack}
            right={
              <IconButton
                name="refresh"
                tone="dark"
                accessibilityLabel="Refresh student profile"
                onPress={() => void load()}
              />
            }
          />
        }
        padded
        footer={
          <AppButton
            label={student.blocked ? "Restore Booking Access" : "Pause Booking Access"}
            icon={student.blocked ? "play-circle-outline" : "pause-circle-outline"}
            variant={student.blocked ? "primary" : "dangerOutline"}
            disabled={working}
            onPress={() => (student.blocked ? setUnblockOpen(true) : setBlockOpen(true))}
          />
        }
      >
        <View style={{ paddingTop: spacing.lg, gap: spacing.lg }}>
          {notice ? <Banner tone="success" message={notice} /> : null}
          {error && student ? <Banner tone="error" message={error} /> : null}

          {/* Identity ---------------------------------------------------- */}
          <FadeSlideIn offset={12}>
            <Card style={{ gap: spacing.md }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
                <Avatar name={student.name} size={62} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[typography.headlineMd, { color: colors.onSurface }]} numberOfLines={1}>
                    {student.name}
                  </Text>
                  <Text style={[typography.bodySm, { color: colors.onSurfaceMuted, marginTop: 2 }]} numberOfLines={1}>
                    {student.email}
                  </Text>
                </View>
              </View>

              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                <Pill
                  label={student.blocked ? "Access paused" : "Access active"}
                  tone={student.blocked ? "danger" : "success"}
                  icon={student.blocked ? "pause-circle-outline" : "checkmark-circle-outline"}
                />
                <Pill
                  label={pendingVerification ? "Needs review" : "Roll number verified"}
                  tone={pendingVerification ? "warning" : "info"}
                  icon={pendingVerification ? "alert-circle-outline" : "shield-checkmark-outline"}
                />
                {student.emailVerified === false ? (
                  <Pill label="Email unverified" tone="neutral" icon="mail-outline" />
                ) : null}
              </View>

              {student.blocked && (student.blockReason || student.blockUntil) ? (
                <View
                  style={{
                    backgroundColor: colors.errorSoft,
                    borderRadius: radius.md,
                    padding: spacing.md,
                    gap: 2,
                  }}
                >
                  <Text style={[typography.labelMd, { color: colors.error }]}>Booking access paused</Text>
                  <Text style={[typography.fine, { color: colors.errorDark }]}>
                    {student.blockReason || "No reason recorded"}
                    {student.blockUntil ? ` · until ${formatDateShort(student.blockUntil)}` : ""}
                  </Text>
                </View>
              ) : null}
            </Card>
          </FadeSlideIn>

          {/* Activity ---------------------------------------------------- */}
          <FadeSlideIn delay={60} offset={12}>
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <StatTile
                icon="calendar-outline"
                value={bookings.length}
                label="Total bookings"
                note="All time"
              />
              <StatTile
                icon="time-outline"
                value={upcoming.length}
                label="Upcoming"
                note="Still to play"
              />
              <StatTile
                icon="close-circle-outline"
                value={cancelled.length}
                label="Cancelled"
                note="By student or office"
              />
            </View>
          </FadeSlideIn>

          {/* Academic ---------------------------------------------------- */}
          <FadeSlideIn delay={120} offset={12}>
            <Card padded={false} flat style={{ overflow: "hidden" }}>
              <View style={{ padding: spacing.lg, paddingBottom: spacing.sm }}>
                <SectionHeader
                  title="Academic Record"
                  caption={student.academicUpdatedAt ? `Updated ${formatDateTime(student.academicUpdatedAt)}` : "As confirmed at registration"}
                  actionLabel="Correct"
                  actionTone="editable"
                  onAction={openAcademic}
                  style={{ marginBottom: 0 }}
                />
              </View>
              <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.md }}>
                <InfoRow label="Programme" value={programmeLabel || "Not set"} icon="school-outline" />
                <InfoRow label="Department" value={departmentLabel || "Not set"} icon="business-outline" />
                <InfoRow
                  label="Year & semester"
                  value={
                    student.academicStatus === "completed"
                      ? "Completed"
                      : student.currentYear && student.currentSemester
                        ? `${yearLabel(student.currentYear)} · ${semesterLabel(student.currentSemester)}`
                        : "Pending"
                  }
                  icon="reader-outline"
                />
                <InfoRow
                  label="Admission year"
                  value={student.admissionYear ? String(student.admissionYear) : "—"}
                  icon="calendar-outline"
                />
                <InfoRow
                  label="Expected graduation"
                  value={student.graduationYear ? String(student.graduationYear) : "—"}
                  icon="ribbon-outline"
                />
                <InfoRow
                  label="Record source"
                  value={student.academicSource === "self_reported" ? "Confirmed by student" : "Academic calendar"}
                  icon="git-branch-outline"
                />
              </View>
            </Card>
          </FadeSlideIn>

          {/* Identity & access ------------------------------------------- */}
          <FadeSlideIn delay={180} offset={12}>
            <Card padded={false} flat style={{ overflow: "hidden" }}>
              <View style={{ padding: spacing.lg, paddingBottom: spacing.sm }}>
                <SectionHeader
                  title="Identity & Access"
                  caption="Roll number, contact and verification state"
                  style={{ marginBottom: 0 }}
                />
              </View>
              <View style={{ paddingHorizontal: spacing.lg }}>
                <InfoRow label="Roll number" value={student.rollNumber ?? "—"} icon="barcode-outline" />
                <InfoRow label="Student ID" value={student.studentId ?? "—"} icon="card-outline" />
                <InfoRow
                  label="Email verified"
                  value={student.emailVerified === false ? "No" : "Yes"}
                  icon="mail-outline"
                />
                <InfoRow
                  label="Registered"
                  value={formatDateTime(student.createdAt)}
                  icon="time-outline"
                />
              </View>

              {student.verificationNote ? (
                <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm }}>
                  <View
                    style={{
                      backgroundColor: colors.warningSoft,
                      borderRadius: radius.md,
                      padding: spacing.md,
                      gap: 2,
                    }}
                  >
                    <Text style={[typography.labelMd, { color: colors.onSurface }]}>Correction needed</Text>
                    <Text style={[typography.fine, { color: colors.onSurfaceVariant }]}>
                      {student.verificationNote}
                    </Text>
                  </View>
                </View>
              ) : null}

              <View
                style={{
                  flexDirection: "row",
                  gap: spacing.sm,
                  padding: spacing.lg,
                  paddingTop: spacing.md,
                }}
              >
                {pendingVerification ? (
                  <AppButton
                    label="Verify Details"
                    size="sm"
                    icon="shield-checkmark-outline"
                    editable
                    disabled={working}
                    onPress={() => setVerifyOpen(true)}
                    style={{ flex: 1 }}
                  />
                ) : (
                  <AppButton
                    label="Flag Roll Number"
                    size="sm"
                    variant="secondary"
                    icon="flag-outline"
                    disabled={working}
                    onPress={() => setFlagOpen(true)}
                    style={{ flex: 1 }}
                  />
                )}
                <AppButton
                  label="Correct Record"
                  size="sm"
                  variant="outline"
                  icon="create-outline"
                  disabled={working}
                  onPress={openAcademic}
                  style={{ flex: 1 }}
                />
              </View>
            </Card>
          </FadeSlideIn>

          {/* Booking history --------------------------------------------- */}
          <FadeSlideIn delay={240} offset={12}>
            <View>
              <SectionHeader
                title="Booking History"
                caption={`${bookings.length} booking${bookings.length === 1 ? "" : "s"} · newest upcoming first`}
              />
              {history.length === 0 ? (
                <Card flat tone="muted">
                  <EmptyState
                    icon="calendar-outline"
                    title="No bookings yet"
                    body={`${student.name.split(" ")[0]} has not reserved a turf.`}
                  />
                </Card>
              ) : (
                <View style={{ gap: spacing.sm }}>
                  {history.map((booking, index) => (
                    <FadeSlideIn key={booking.id} delay={Math.min(index, 6) * 45} offset={10}>
                      <AdminBookingRow
                        booking={booking}
                        onPress={() =>
                          router.push({
                            pathname: "/(admin)/admin-booking/[id]",
                            params: { id: booking.id },
                          })
                        }
                      />
                    </FadeSlideIn>
                  ))}
                </View>
              )}
            </View>
          </FadeSlideIn>

          <Divider />
          <Text style={[typography.fine, { color: colors.onSurfaceMuted, lineHeight: 17 }]}>
            Booking is free for students. Every change made here is written to the audit log with your
            name and reason.
          </Text>
        </View>
      </Screen>

      <AdminNavBar active="more" />

      <ConfirmDialog
        visible={verifyOpen}
        title="Verify student details?"
        body={`Confirm that ${student.name}'s roll number (${
          student.rollNumber ?? "—"
        }), programme and admission year match the college record.`}
        confirmLabel="Verify"
        loading={working}
        onCancel={() => setVerifyOpen(false)}
        onConfirm={() => void verifyStudent()}
      />

      <ConfirmDialog
        visible={flagOpen}
        title="Flag this roll number?"
        body={`${student.name} keeps booking access, but the profile is marked for correction and the student is asked to contact the sports office.`}
        confirmLabel="Flag Roll Number"
        destructive
        withReason
        reasonLabel="What is wrong?"
        reasonPlaceholder="e.g. Roll number does not match the programme"
        loading={working}
        onCancel={() => setFlagOpen(false)}
        onConfirm={(reason) => void flagStudent(reason)}
      />

      <ConfirmDialog
        visible={blockOpen}
        title="Pause booking access?"
        body={`${student.name} can still sign in but will not be able to book a turf. The student is notified with your reason.`}
        confirmLabel="Pause Access"
        destructive
        withReason
        reasonLabel="Reason"
        reasonPlaceholder="e.g. Misuse of turf"
        loading={working}
        onCancel={() => setBlockOpen(false)}
        onConfirm={(reason) => void blockStudent(reason)}
      />

      <ConfirmDialog
        visible={unblockOpen}
        title="Restore booking access?"
        body={`${student.name} will be able to book campus turfs again immediately.`}
        confirmLabel="Restore Access"
        loading={working}
        onCancel={() => setUnblockOpen(false)}
        onConfirm={() => void unblockStudent()}
      />

      <Modal
        visible={academicOpen}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setAcademicOpen(false)}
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
            onPress={() => setAcademicOpen(false)}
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
              {student.name} · {student.rollNumber ?? "no roll number"}
            </Text>

            <Text style={[typography.labelMd, { color: colors.editable }]}>Academic Year</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              {yearOptionsForDuration(programmeDuration(student.programmeId)).map((year) => (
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
                onPress={() => setAcademicOpen(false)}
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
    </View>
  );
}
