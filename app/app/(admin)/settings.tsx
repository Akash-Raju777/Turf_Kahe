import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { getApi } from "@/src/services/api";
import { useSession } from "@/src/auth/session";
import { AuditLog, SettingsEntry } from "@/src/types";
import { colors, spacing, typography } from "@/src/theme";
import {
  AdminHeader,
  AdminNavBar,
  Bullet,
  Card,
  ConfirmDialog,
  Divider,
  ErrorState,
  FadeSlideIn,
  InfoRow,
  InfoSheet,
  MenuRow,
  Screen,
  SectionHeader,
  SkeletonCard,
  formatDateTime,
} from "@/src/ui";

type SheetKey = "rules" | "notifications" | "profile" | null;

const RULES: Record<string, { label: string; format: (value: SettingsEntry["value"]) => string }> = {
  dailyLimit: { label: "Active bookings per student per day", format: (v) => String(v) },
  cancellationCutoffMinutes: {
    label: "Cancellation cutoff",
    format: (v) => `${Number(v) / 60} hours before the slot`,
  },
  bookingWindowDays: { label: "Booking window", format: (v) => `Today plus ${v} days` },
  bookingClosesMinutesBeforeStart: {
    label: "Booking closes",
    format: (v) => `${v} minutes before the slot`,
  },
  checkInWindowMinutesBefore: { label: "Check-in opens", format: (v) => `${v} minutes before start` },
  checkInWindowMinutesAfter: { label: "Check-in closes", format: (v) => `${v} minutes after start` },
  noShowThreshold: { label: "No-show threshold", format: (v) => `${v} no-shows` },
  noShowWindowDays: { label: "No-show window", format: (v) => `Within ${v} days` },
  noShowSuspensionDays: { label: "Suspension length", format: (v) => `${v} days` },
};

export default function AdminSettings() {
  const router = useRouter();
  const { state } = useSession();
  const [settings, setSettings] = useState<SettingsEntry[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sheet, setSheet] = useState<SheetKey>(null);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [working, setWorking] = useState(false);

  const load = useCallback(async () => {
    try {
      setError("");
      const [ruleSettings, auditLogs] = await Promise.all([getApi().getSettings(), getApi().getAuditLog(10)]);
      setSettings(ruleSettings);
      setLogs(auditLogs);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load admin data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const user = state.status === "authenticated" ? state.session.user : null;

  const handleLogout = async () => {
    setWorking(true);
    try {
      await getApi().logout();
      setLogoutOpen(false);
      router.replace("/(auth)/login");
    } finally {
      setWorking(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surfaceTint }}>
      <Screen
        header={
          <AdminHeader
            title="More & Settings"
            subtitle="Facility rules, student access and account"
            eyebrow="KAHE TURF ADMIN"
          />
        }
        padded
      >
        <View style={{ paddingTop: spacing.lg, gap: spacing.xl }}>
          {loading ? (
            <>
              <SkeletonCard />
              <SkeletonCard />
            </>
          ) : error && settings.length === 0 ? (
            <ErrorState title="Settings unavailable" message={error} onRetry={() => void load()} />
          ) : (
            <>
              <FadeSlideIn offset={12}>
              <View>
                <SectionHeader title="Availability & Operations" />
                <Card padded={false} flat style={{ overflow: "hidden" }}>
                  <MenuRow
                    icon="calendar-outline"
                    label="Availability & Time Slots"
                    description="Fixed slots, blocks and closures"
                    onPress={() => router.push("/(admin)/availability")}
                  />
                  <Divider style={{ marginLeft: 64 }} />
                  <MenuRow
                    icon="shield-checkmark-outline"
                    label="Booking Rules"
                    description="Window, cutoff, limits and check-in"
                    onPress={() => setSheet("rules")}
                  />
                  <Divider style={{ marginLeft: 64 }} />
                  <MenuRow
                    icon="people-outline"
                    label="Students & Access"
                    description="Search students, block or restore access"
                    onPress={() => router.push("/(admin)/students")}
                  />
                </Card>
              </View>
              </FadeSlideIn>

              <FadeSlideIn delay={70} offset={12}>
              <View>
                <SectionHeader title="Account & Alerts" />
                <Card padded={false} flat style={{ overflow: "hidden" }}>
                  <MenuRow
                    icon="notifications-outline"
                    label="Notifications"
                    description="What students are notified about"
                    onPress={() => setSheet("notifications")}
                  />
                  <Divider style={{ marginLeft: 64 }} />
                  <MenuRow
                    icon="person-outline"
                    label="Admin Profile"
                    description={user?.email ?? "Sports office account"}
                    onPress={() => setSheet("profile")}
                  />
                  <Divider style={{ marginLeft: 64 }} />
                  <MenuRow
                    icon="log-out-outline"
                    label="Log Out"
                    tone="danger"
                    onPress={() => setLogoutOpen(true)}
                  />
                </Card>
              </View>
              </FadeSlideIn>

              <FadeSlideIn delay={140} offset={12}>
              <View>
                <SectionHeader title="Recent Admin Activity" caption="Newest audit entries (read-only)" />
                <Card padded={false} flat style={{ overflow: "hidden" }}>
                  {logs.length === 0 ? (
                    <Text style={[typography.bodySm, { color: colors.onSurfaceMuted, padding: spacing.lg }]}>
                      No admin activity recorded yet.
                    </Text>
                  ) : (
                    logs.map((log, index) => (
                      <View
                        key={log.id}
                        style={{
                          padding: spacing.md,
                          borderTopWidth: index === 0 ? 0 : 1,
                          borderTopColor: colors.outlineVariant,
                        }}
                      >
                        <Text style={[typography.labelMd, { color: colors.onSurface }]}>
                          {log.action.replaceAll("_", " ")}
                        </Text>
                        <Text style={[typography.fine, { color: colors.onSurfaceMuted, marginTop: 2 }]}>
                          {log.adminName} · {log.entityType} {log.entityId}
                        </Text>
                        {log.reason || log.newValue ? (
                          <Text style={[typography.fine, { color: colors.onSurfaceVariant, marginTop: 2 }]}>
                            {log.reason || log.newValue}
                          </Text>
                        ) : null}
                        <Text style={[typography.fine, { color: colors.onSurfaceDisabled, marginTop: 2 }]}>
                          {formatDateTime(log.createdAt)}
                        </Text>
                      </View>
                    ))
                  )}
                </Card>
              </View>
              </FadeSlideIn>

              <Text style={[typography.fine, { color: colors.onSurfaceMuted, textAlign: "center" }]}>
                Booking is free for students. Audit entries cannot be edited or deleted from the app.
              </Text>
            </>
          )}
        </View>
      </Screen>

      <AdminNavBar active="more" />

      <InfoSheet
        visible={sheet === "rules"}
        title="Booking Rules"
        subtitle="Stored as admin settings, applied to every booking"
        onClose={() => setSheet(null)}
      >
        {settings.map((entry) => {
          const rule = RULES[entry.key];
          return (
            <InfoRow
              key={entry.key}
              label={rule?.label ?? entry.key.replaceAll(/([A-Z])/g, " $1")}
              value={rule ? rule.format(entry.value) : String(entry.value)}
            />
          );
        })}
        <Text style={[typography.fine, { color: colors.onSurfaceMuted, marginTop: spacing.md }]}>
          Rules are confirmed with the college and enforced on every booking. Phase 1 stores them on this device.
        </Text>
      </InfoSheet>

      <InfoSheet
        visible={sheet === "notifications"}
        title="Notifications"
        subtitle="In-app updates generated by booking activity"
        onClose={() => setSheet(null)}
      >
        <Bullet>Booking confirmed</Bullet>
        <Bullet>Booking cancelled by the student or the sports office</Bullet>
        <Bullet>Booking moved to another turf, date or slot</Bullet>
        <Bullet>Slot or date blocked for maintenance, events or weather</Bullet>
        <Bullet>No-show recorded and booking access suspended or restored</Bullet>
        <Text style={[typography.fine, { color: colors.onSurfaceMuted, marginTop: spacing.md }]}>
          Students see these notifications in the app. Push reminders require the Phase 2 backend.
        </Text>
      </InfoSheet>

      <InfoSheet
        visible={sheet === "profile"}
        title="Admin Profile"
        subtitle="Sports office account"
        onClose={() => setSheet(null)}
      >
        <InfoRow label="Name" value={user?.name ?? "Sports Office Admin"} />
        <InfoRow label="Email" value={user?.email ?? "—"} />
        <InfoRow label="Role" value="Administrator" />
        <InfoRow label="Staff ID" value={user?.studentId ?? "—"} />
        <InfoRow label="Department" value={user?.department ?? "Sports"} />
      </InfoSheet>

      <ConfirmDialog
        visible={logoutOpen}
        title="Log out of admin?"
        body="You will need your sports office account to manage bookings again."
        confirmLabel="Log Out"
        cancelLabel="Stay Signed In"
        destructive
        loading={working}
        onCancel={() => setLogoutOpen(false)}
        onConfirm={() => void handleLogout()}
      />
    </View>
  );
}
