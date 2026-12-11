import { useCallback, useRef, useState, type ComponentRef } from "react";
import { BackHandler, Text, View, Pressable } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { BlurTargetView } from "expo-blur";
import { Ionicons } from "@expo/vector-icons";
import { getApi } from "@/src/services/api";
import { useSession } from "@/src/auth/session";
import { INFO_DOCS } from "@/src/content";
import { semesterLabel, yearLabel } from "@/src/academic/standing";
import { colors, radius, spacing, typography, shadows } from "@/src/theme";
import {
  AppBar,
  AppButton,
  Avatar,
  Banner,
  Card,
  ConfirmDialog,
  Divider,
  FadeSlideIn,
  InfoSheet,
  Pill,
  Screen,
  usePullToRefresh,
} from "@/src/ui";

type DocKey = keyof typeof INFO_DOCS;

export default function Profile() {
  const router = useRouter();
  const { state, refreshSession, endGuest } = useSession();
  const [sheet, setSheet] = useState<DocKey | null>(null);
  const blurTarget = useRef<ComponentRef<typeof View>>(null);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [working, setWorking] = useState(false);
  const [actionError, setActionError] = useState("");
  const { refreshControl } = usePullToRefresh(async () => {
    setActionError("");
    try {
      await refreshSession();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not refresh your profile.");
    }
  });

  useFocusEffect(useCallback(() => () => setSheet(null), []));

  useFocusEffect(
    useCallback(() => {
      if (!sheet) return;
      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        setSheet(null);
        return true;
      });
      return () => subscription.remove();
    }, [sheet])
  );

  const user = state.status === "authenticated" ? state.session.user : null;

  useFocusEffect(
    useCallback(() => {
      void refreshSession().catch(() => undefined);
    }, [refreshSession])
  );

  if (state.status === "loading") return null;

  const doc = sheet ? INFO_DOCS[sheet] : null;

  const infoSheet = (
    <InfoSheet
      visible={!!doc}
      title={doc?.title ?? ""}
      subtitle={doc?.subtitle}
      onClose={() => setSheet(null)}
      blurTarget={blurTarget}
    >
      {doc?.sections.map((section) => (
        <View key={section.heading} style={{ marginBottom: spacing.lg }}>
          <Text style={[typography.titleMd, { color: colors.onSurface }]}>{section.heading}</Text>
          <Text
            style={[
              typography.bodyMd,
              { color: colors.onSurfaceMuted, marginTop: 4, lineHeight: 21 },
            ]}
          >
            {section.body}
          </Text>
        </View>
      ))}
    </InfoSheet>
  );

  // Guest mode
  if (state.status === "guest") {
    const exitGuest = async () => {
      setWorking(true);
      setActionError("");
      try {
        await endGuest();
        router.replace("/(auth)/splash");
      } catch (e) {
        setActionError(e instanceof Error ? e.message : "Could not leave guest mode.");
      } finally {
        setWorking(false);
      }
    };

    return (
      <View style={{ flex: 1 }}>
        <Screen header={<AppBar title="Guest" />} padded refreshControl={refreshControl}>
          <View style={{ paddingTop: spacing.xxxl, gap: spacing.section }}>
            {actionError ? <Banner tone="error" message={actionError} /> : null}
            <FadeSlideIn>
              <View style={{ alignItems: "center", gap: spacing.lg }}>
                <View
                  style={{
                    width: 96,
                    height: 96,
                    borderRadius: 48,
                    backgroundColor: colors.surfaceContainer,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons name="person-outline" size={40} color={colors.primary} />
                </View>
                <View style={{ alignItems: "center", gap: spacing.xs }}>
                  <Text style={[typography.headlineLg, { color: colors.onSurface }]}>
                    Browsing as Guest
                  </Text>
                  <Text
                    style={[
                      typography.bodyMd,
                      { color: colors.onSurfaceMuted, textAlign: "center", maxWidth: 280 },
                    ]}
                  >
                    Sign in with your KAHE email to book turfs
                  </Text>
                </View>
              </View>
            </FadeSlideIn>

            <AppButton
              label="Sign in"
              iconRight="arrow-forward"
              loading={working}
              onPress={() => void exitGuest()}
            />

            <View style={{ gap: spacing.sm, marginTop: spacing.xl }}>
              <ActionTile icon="help-circle-outline" label="Help & Support" onPress={() => setSheet("help")} />
              <ActionTile icon="shield-checkmark-outline" label="Privacy Policy" onPress={() => setSheet("privacy")} />
              <ActionTile icon="document-text-outline" label="Terms & Conditions" onPress={() => setSheet("terms")} />
            </View>
          </View>
        </Screen>
        {infoSheet}
      </View>
    );
  }

  if (!user) return null;

  const handleLogout = async () => {
    setWorking(true);
    setActionError("");
    try {
      await getApi().logout();
      await refreshSession();
      router.replace("/(auth)/splash");
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Could not log out.");
    } finally {
      setLogoutOpen(false);
      setWorking(false);
    }
  };

  const standing =
    user.academicStatus === "completed"
      ? "Programme completed"
      : user.currentYear && user.currentSemester
        ? `${yearLabel(user.currentYear)} · ${semesterLabel(user.currentSemester)}`
        : "Pending verification";

  const profileContent = (
    <Screen header={<AppBar title="Profile" />} padded refreshControl={refreshControl}>
      <View style={{ paddingTop: spacing.xl, gap: spacing.xl }}>
        {actionError ? <Banner tone="error" message={actionError} /> : null}

        {/* Hero Card - Avatar + Identity */}
        <FadeSlideIn scaleFrom={0.95} offset={12}>
          <Card
            tone="green"
            style={{
              alignItems: "center",
              paddingVertical: spacing.xl,
              gap: spacing.lg,
            }}
          >
            <Avatar name={user.name} size={80} tone="green" />
            <View style={{ alignItems: "center", gap: spacing.xs }}>
              <Text style={[typography.headlineLg, { color: colors.onPrimary }]}>{user.name}</Text>
              <Text style={[typography.bodyMd, { color: colors.onPrimaryMuted }]}>
                {user.rollNumber ?? user.studentId ?? user.email}
              </Text>
            </View>
            {user.rollNumberVerified !== false ? (
              <Pill label="Verified Student" tone="success" icon="checkmark-circle" />
            ) : null}
          </Card>
        </FadeSlideIn>

        {/* Academic Info Card */}
        <FadeSlideIn delay={70} offset={10}>
          <Card style={{ gap: spacing.md }}>
            <Text style={[typography.titleLg, { color: colors.onSurface }]}>Academic Profile</Text>
            <View style={{ gap: spacing.md }}>
              <InfoRow label="Programme" value={user.programmeName ?? "Not set"} />
              <Divider />
              <InfoRow label="Standing" value={standing} />
              <Divider />
              <InfoRow label="Department" value={user.department ?? "Not set"} />
            </View>
            {user.rollNumberVerified === false ? (
              <Pill label="Details pending verification" tone="warning" icon="alert-circle-outline" />
            ) : null}
          </Card>
        </FadeSlideIn>

        {/* Account Actions */}
        <FadeSlideIn delay={120} offset={10}>
          <View style={{ gap: spacing.md }}>
            <Text style={[typography.titleMd, { color: colors.onSurface }]}>Account</Text>
            <View style={{ gap: spacing.sm }}>
              <ActionTile
                icon="create-outline"
                label="Edit Profile"
                onPress={() => router.push("/profile/edit")}
              />
              <ActionTile
                icon="mail-outline"
                label="College Email"
                value={user.email}
              />
            </View>
          </View>
        </FadeSlideIn>

        {/* Info & Support */}
        <FadeSlideIn delay={170} offset={10}>
          <View style={{ gap: spacing.md }}>
            <Text style={[typography.titleMd, { color: colors.onSurface }]}>Info & Support</Text>
            <View style={{ gap: spacing.sm }}>
              <ActionTile icon="help-circle-outline" label="Help & Support" onPress={() => setSheet("help")} />
              <ActionTile icon="shield-checkmark-outline" label="Privacy Policy" onPress={() => setSheet("privacy")} />
              <ActionTile icon="document-text-outline" label="Terms & Conditions" onPress={() => setSheet("terms")} />
              <ActionTile icon="information-circle-outline" label="About App" onPress={() => setSheet("about")} />
            </View>
          </View>
        </FadeSlideIn>

        {/* Logout */}
        <FadeSlideIn delay={220} offset={10}>
          <Pressable
            onPress={() => setLogoutOpen(true)}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: spacing.sm,
              paddingVertical: spacing.lg,
              borderRadius: radius.lg,
              backgroundColor: pressed ? colors.errorSoft : colors.surface,
              borderWidth: 1,
              borderColor: colors.outlineVariant,
              ...shadows.sm,
              transform: [{ scale: pressed ? 0.98 : 1 }],
            })}
          >
            <Ionicons name="log-out-outline" size={18} color={colors.error} />
            <Text style={[typography.labelLg, { color: colors.error }]}>Logout</Text>
          </Pressable>
        </FadeSlideIn>

        {/* Footer */}
        <Text
          style={[
            typography.fine,
            { color: colors.onSurfaceDisabled, textAlign: "center", marginTop: spacing.sm },
          ]}
        >
          Karpagam Academy of Higher Education
        </Text>
      </View>

      <ConfirmDialog
        visible={logoutOpen}
        title="Logout?"
        body="You will need to sign in again to book turfs."
        confirmLabel="Logout"
        cancelLabel="Cancel"
        destructive
        loading={working}
        onCancel={() => setLogoutOpen(false)}
        onConfirm={() => void handleLogout()}
      />
    </Screen>
  );

  return (
    <View style={{ flex: 1 }}>
      <BlurTargetView
        ref={blurTarget}
        style={{ flex: 1 }}
        importantForAccessibility={doc ? "no-hide-descendants" : "auto"}
        accessibilityElementsHidden={!!doc}
      >
        {profileContent}
      </BlurTargetView>
      {infoSheet}
    </View>
  );
}

/** Simple info row - label and value only */
function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 44 }}>
      <Text style={[typography.bodyMd, { color: colors.onSurfaceMuted }]}>{label}</Text>
      <Text style={[typography.bodyMd, { color: colors.onSurface, flex: 1, textAlign: "right" }]} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

/** Clean action tile with icon + press feedback */
function ActionTile({
  icon,
  label,
  onPress,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress?: () => void;
  value?: string;
}) {
  const isInteractive = !!onPress;
  const content = (
    <>
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 20,
          backgroundColor: colors.surfaceContainer,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name={icon} size={20} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[typography.bodyMd, { color: colors.onSurface }]}>{label}</Text>
        {value ? (
          <Text style={[typography.bodySm, { color: colors.onSurfaceMuted, marginTop: 2 }]} numberOfLines={1}>
            {value}
          </Text>
        ) : null}
      </View>
      {isInteractive ? <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceVariant} /> : null}
    </>
  );

  if (!isInteractive) {
    return (
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.md,
          paddingVertical: spacing.md,
          paddingHorizontal: spacing.lg,
          borderRadius: radius.lg,
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.outlineVariant,
          ...shadows.sm,
        }}
      >
        {content}
      </View>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        paddingVertical: spacing.md,
        paddingHorizontal: spacing.lg,
        borderRadius: radius.lg,
        backgroundColor: pressed ? colors.surfaceContainerLow : colors.surface,
        borderWidth: 1,
        borderColor: colors.outlineVariant,
        ...shadows.sm,
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}
    >
      {content}
    </Pressable>
  );
}
