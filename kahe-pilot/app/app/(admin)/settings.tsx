import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { getApi } from "@/src/services/api";
import { useSession } from "@/src/auth/session";
import { SettingsEntry } from "@/src/types";
import { colors, spacing, typography } from "@/src/theme";
import {
  AdminHeader,
  AdminNavBar,
  AppButton,
  Banner,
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
  TextField,
} from "@/src/ui";

type SheetKey = "rules" | "notifications" | "profile" | null;

type RuleDefinition = {
  label: string;
  format: (value: SettingsEntry["value"]) => string;
  min: number;
  max: number;
};

const RULES: Record<string, RuleDefinition> = {
  dailyLimit: { label: "Active bookings per student per day", format: (v) => String(v), min: 1, max: 20 },
  bookingWindowDays: { label: "Booking window", format: (v) => `Today plus ${v} days`, min: 0, max: 90 },
  bookingClosesMinutesBeforeStart: {
    label: "Booking closes",
    format: (v) => `${v} minutes before the slot`,
    min: 0,
    max: 1440,
  },
};

export default function AdminSettings() {
  const router = useRouter();
  const { state, refreshSession } = useSession();
  const [settings, setSettings] = useState<SettingsEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sheet, setSheet] = useState<SheetKey>(null);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [working, setWorking] = useState(false);
  const [notice, setNotice] = useState("");
  const [ruleError, setRuleError] = useState("");
  const [ruleSaving, setRuleSaving] = useState(false);
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      setError("");
      const ruleSettings = await getApi().getSettings();
      setSettings(ruleSettings);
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

  const openRules = () => {
    setDraftValues(Object.fromEntries(settings.map((entry) => [entry.key, String(entry.value)])));
    setRuleError("");
    setSheet("rules");
  };

  const saveRules = async () => {
    const updates: { key: string; value: number }[] = [];
    for (const entry of settings) {
      const rule = RULES[entry.key];
      if (!rule) continue;
      const raw = draftValues[entry.key]?.trim();
      const value = Number(raw);
      if (!raw || !Number.isInteger(value) || value < rule.min || value > rule.max) {
        setRuleError(`${rule.label} must be a whole number from ${rule.min} to ${rule.max}.`);
        return;
      }
      if (value !== entry.value) updates.push({ key: entry.key, value });
    }

    setRuleSaving(true);
    setRuleError("");
    try {
      for (const { key, value } of updates) {
        const saved = await getApi().updateSetting(key, value);
        setSettings((current) => current.map((entry) => entry.key === saved.key ? saved : entry));
      }
      await load();
      setSheet(null);
      setNotice(updates.length ? "Booking rules saved." : "Booking rules are already up to date.");
    } catch (e) {
      setRuleError(e instanceof Error ? e.message : "Could not save booking rules.");
    } finally {
      setRuleSaving(false);
    }
  };

  const handleLogout = async () => {
    setWorking(true);
    setError("");
    try {
      await getApi().logout();
      await refreshSession();
      setLogoutOpen(false);
      router.replace("/(auth)/splash");
    } catch (e) {
      setLogoutOpen(false);
      setError(e instanceof Error ? e.message : "Could not log out.");
    } finally {
      setWorking(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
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
          {notice ? <Banner tone="success" message={notice} /> : null}
          {error && settings.length > 0 ? <Banner tone="error" message={error} /> : null}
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
                    editable
                    onPress={() => router.push("/(admin)/availability")}
                  />
                  <Divider style={{ marginLeft: 64 }} />
                  <MenuRow
                    icon="shield-checkmark-outline"
                    label="Booking Rules"
                    description="Booking window and limits"
                    editable
                    onPress={openRules}
                  />
                  <Divider style={{ marginLeft: 64 }} />
                  <MenuRow
                    icon="people-outline"
                    label="Students & Access"
                    description="Search students, block or restore access"
                    editable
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

              <Text style={[typography.fine, { color: colors.onSurfaceMuted, textAlign: "center", marginTop: spacing.lg }]}>
                Booking is free for students. All admin actions are logged to the audit trail.
              </Text>
            </>
          )}
        </View>
      </Screen>

      <AdminNavBar active="more" />

      <InfoSheet
        visible={sheet === "rules"}
        title="Booking Rules"
        subtitle="Edit the timings and limits used by the booking service"
        onClose={() => setSheet(null)}
      >
        <View style={{ gap: spacing.md }}>
          {settings.map((entry) => {
            const rule = RULES[entry.key];
            return rule ? (
              <TextField
                key={entry.key}
                label={rule.label}
                value={draftValues[entry.key] ?? String(entry.value)}
                onChangeText={(value) => setDraftValues((current) => ({ ...current, [entry.key]: value }))}
                keyboardType="number-pad"
                hint={`${rule.format(entry.value)} · allowed ${rule.min}-${rule.max}`}
                editable={!ruleSaving}
                editableAccent
              />
            ) : (
              <InfoRow
                key={entry.key}
                label={entry.key.replaceAll(/([A-Z])/g, " $1")}
                value={String(entry.value)}
              />
            );
          })}
          {ruleError ? <Banner tone="error" message={ruleError} /> : null}
          <AppButton
            label="Save Booking Rules"
            icon="checkmark"
            loading={ruleSaving}
            onPress={() => void saveRules()}
            editable
          />
          <Text style={[typography.fine, { color: colors.onSurfaceMuted }]}>
            These settings are enforced by the booking service. Existing bookings keep their stored
            slot times.
          </Text>
        </View>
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
        <Bullet>Booking access paused or restored</Bullet>
        <Text style={[typography.fine, { color: colors.onSurfaceMuted, marginTop: spacing.md }]}>
          Students see these updates in the app.
        </Text>
      </InfoSheet>

      <InfoSheet
        visible={sheet === "profile"}
        title="Admin Profile"
        subtitle="Sports office account"
        onClose={() => setSheet(null)}
      >
        <InfoRow label="Name" value={user?.name ?? "KAHE Admin"} />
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
