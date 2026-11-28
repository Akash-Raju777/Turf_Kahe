import { useCallback, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { getApi } from "@/src/services/api";
import { IS_DEV } from "@/src/config";
import { useSession } from "@/src/auth/session";
import { INFO_DOCS } from "@/src/content";
import { semesterLabel, yearLabel } from "@/src/academic/standing";
import { colors, radius, spacing, typography } from "@/src/theme";
import {
  AppBar,
  AppButton,
  Avatar,
  Card,
  ConfirmDialog,
  Divider,
  FadeSlideIn,
  InfoRow,
  InfoSheet,
  MenuRow,
  Pill,
  Screen,
  SectionHeader,
} from "@/src/ui";

type DocKey = keyof typeof INFO_DOCS;

export default function Profile() {
  const router = useRouter();
  const { state, refreshSession, endGuest } = useSession();
  const [sheet, setSheet] = useState<DocKey | null>(null);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [working, setWorking] = useState(false);

  const user = state.status === "authenticated" ? state.session.user : null;

  // Recomputes the year/semester whenever the profile is opened. A failed
  // refresh must not produce an unhandled rejection or blank the screen.
  useFocusEffect(
    useCallback(() => {
      void refreshSession().catch(() => undefined);
    }, [refreshSession])
  );

  if (state.status === "loading") return null;

  // Guest mode has its own profile panel — the signed-in layout is untouched.
  if (state.status === "guest") {
    const exitGuest = async () => {
      setWorking(true);
      try {
        await endGuest();
      } catch {
        // The session is local; navigation must still work.
      } finally {
        setWorking(false);
        router.replace("/(auth)/login");
      }
    };

    return (
      <Screen header={<AppBar title="Guest" subtitle="Browsing KAHE Campus Turf" />} padded>
        <View style={{ gap: spacing.lg, paddingTop: spacing.md }}>
          <FadeSlideIn>
            <Card tone="green" style={{ gap: spacing.sm }}>
              <Text
                style={[
                  typography.labelSm,
                  { color: "rgba(255,255,255,0.8)", letterSpacing: 1.4 },
                ]}
              >
                GUEST MODE
              </Text>
              <Text style={[typography.headlineMd, { color: colors.onPrimary }]}>
                You are exploring as a guest
              </Text>
              <Text
                style={[
                  typography.bodyMd,
                  { color: "rgba(255,255,255,0.9)", lineHeight: 20 },
                ]}
              >
                Browse the three turfs, photos, sports and live slot availability. Booking,
                cancellations and booking history need your verified KAHE college email.
              </Text>
            </Card>
          </FadeSlideIn>

          <AppButton
            label="SIGN IN"
            iconRight="arrow-forward"
            loading={working}
            onPress={() => void exitGuest()}
          />

          <Text style={[typography.fine, { color: colors.onSurfaceMuted, textAlign: "center" }]}>
            Signing in replaces this guest session. Student bookings are always free.
          </Text>
        </View>
      </Screen>
    );
  }

  if (!user) return null;

  const handleLogout = async () => {
    setWorking(true);
    try {
      await getApi().logout();
    } catch {
      // Even if local cleanup fails, the student must be able to leave.
    } finally {
      await refreshSession().catch(() => undefined);
      setLogoutOpen(false);
      setWorking(false);
      router.replace("/(auth)/login");
    }
  };

  const doc = sheet ? INFO_DOCS[sheet] : null;
  const standing =
    user.academicStatus === "completed"
      ? "Programme completed"
      : user.currentYear && user.currentSemester
        ? `${yearLabel(user.currentYear)} · ${semesterLabel(user.currentSemester)}`
        : "Semester pending verification";

  return (
    <Screen
      scroll={false}
      padded={false}
      header={<AppBar title="Profile" subtitle="Your KAHE student account" />}
    >
      <ScrollView
        contentContainerStyle={{
          padding: spacing.page,
          paddingBottom: spacing.xxxl,
          gap: spacing.lg,
        }}
        showsVerticalScrollIndicator={false}
      >
        <FadeSlideIn scaleFrom={0.97} offset={10}>
          <Card tone="green" style={{ overflow: "hidden" }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
              <FadeSlideIn scaleFrom={0.8} offset={0} delay={120} duration={380}>
                <Avatar name={user.name} size={62} tone="green" />
              </FadeSlideIn>
              <View style={{ flex: 1 }}>
                <Text style={[typography.titleLg, { color: colors.onPrimary }]} numberOfLines={1}>
                  {user.name}
                </Text>
                <Text
                  style={[typography.bodySm, { color: "rgba(255,255,255,0.82)", marginTop: 2 }]}
                  numberOfLines={1}
                >
                  {user.rollNumber ?? user.studentId ?? user.email}
                </Text>
              </View>
            </View>

            <Text
              style={[typography.bodyMd, { color: "rgba(255,255,255,0.9)", marginTop: spacing.md }]}
              numberOfLines={2}
            >
              {user.programmeName ?? "Programme not set"}
            </Text>
            <Text style={[typography.labelMd, { color: colors.onPrimary, marginTop: 4 }]}>
              {standing}
            </Text>

            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: spacing.md }}>
              {[
                "Student",
                user.degree,
                user.rollNumberVerified === false ? "Verification pending" : "Verified student",
              ]
                .filter((value): value is string => !!value)
                .map((value) => (
                  <View
                    key={value}
                    style={{
                      backgroundColor: "rgba(255,255,255,0.14)",
                      borderRadius: radius.full,
                      paddingHorizontal: spacing.sm,
                      paddingVertical: 4,
                    }}
                  >
                    <Text style={[typography.labelSm, { color: colors.onPrimary, letterSpacing: 0 }]}>
                      {value}
                    </Text>
                  </View>
                ))}
            </View>
          </Card>
        </FadeSlideIn>

        <FadeSlideIn delay={70} offset={12}>
          <Card style={{ gap: spacing.xs }}>
            <SectionHeader title="Academic Profile" caption="Updates automatically each semester" />
            <InfoRow label="Roll Number" value={user.rollNumber ?? user.studentId ?? "Not set"} icon="id-card-outline" emphasis />
            <Divider />
            <InfoRow label="Department" value={user.department ?? "Not set"} icon="business-outline" />
            <Divider />
            <InfoRow
              label="Admission Year"
              value={user.admissionYear ? String(user.admissionYear) : "Not set"}
              icon="calendar-outline"
            />
            <Divider />
            <InfoRow
              label="Academic Year"
              value={user.academicYearLabel ?? "Pending verification"}
              icon="time-outline"
            />
            {user.rollNumberVerified === false ? (
              <Pill label="Details pending sports office review" tone="warning" icon="alert-circle-outline" />
            ) : (
              <Pill label="Identity details verified" tone="success" icon="shield-checkmark-outline" />
            )}
          </Card>
        </FadeSlideIn>

        <FadeSlideIn delay={120} offset={12}>
          <Card style={{ gap: spacing.xs }}>
            <SectionHeader title="Account" />
            <InfoRow label="College Email" value={user.email} icon="mail-outline" />
            <Divider />
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 9 }}>
              <Text style={[typography.bodyMd, { color: colors.onSurfaceMuted }]}>Email Status</Text>
              <Pill
                label={user.emailVerified === false ? "Not verified" : "Verified"}
                tone={user.emailVerified === false ? "warning" : "success"}
              />
            </View>
          </Card>
        </FadeSlideIn>

        <FadeSlideIn delay={170} offset={12}>
          <Card padded={false} flat style={{ overflow: "hidden" }}>
            <MenuRow
              icon="create-outline"
              label="Edit Profile"
              description="Update your display name"
              onPress={() => router.push("/profile/edit")}
            />
            <Divider style={{ marginLeft: 64 }} />
            <MenuRow
              icon="calendar-outline"
              label="My Bookings"
              description="Upcoming, past and cancelled slots"
              onPress={() => router.push("/(tabs)/bookings")}
            />
            <Divider style={{ marginLeft: 64 }} />
            <MenuRow
              icon="notifications-outline"
              label="Notifications"
              description="Booking confirmations and updates"
              onPress={() => router.push("/(tabs)/notifications")}
            />
          </Card>
        </FadeSlideIn>

        <FadeSlideIn delay={220} offset={12}>
          <Card padded={false} flat style={{ overflow: "hidden" }}>
            <MenuRow
              icon="help-circle-outline"
              label="Help & Support"
              description="Booking, check-in and turf rules"
              onPress={() => setSheet("help")}
            />
            <Divider style={{ marginLeft: 64 }} />
            <MenuRow
              icon="shield-checkmark-outline"
              label="Privacy Policy"
              description="How your data is used"
              onPress={() => setSheet("privacy")}
            />
            <Divider style={{ marginLeft: 64 }} />
            <MenuRow
              icon="document-text-outline"
              label="Terms & Conditions"
              description="Eligibility and booking terms"
              onPress={() => setSheet("terms")}
            />
            <Divider style={{ marginLeft: 64 }} />
            <MenuRow
              icon="information-circle-outline"
              label="About App"
              description="Karpagam Campus Turf v1.0.0"
              onPress={() => setSheet("about")}
            />
          </Card>
        </FadeSlideIn>

        <FadeSlideIn delay={260} offset={12}>
          <Card padded={false} flat style={{ overflow: "hidden" }}>
            <MenuRow
              icon="log-out-outline"
              label="Logout"
              tone="danger"
              onPress={() => setLogoutOpen(true)}
              right={<Ionicons name="log-out-outline" size={17} color={colors.primaryDeep} />}
            />
            {IS_DEV ? (
              <>
                <Divider style={{ marginLeft: 64 }} />
                <MenuRow
                  icon="refresh-outline"
                  label="Reset Onboarding (DEV)"
                  description="Replay the first-launch intro"
                  onPress={() => {
                    void getApi()
                      .clearOnboardingSeen()
                      .then(() => router.replace("/onboarding"))
                      .catch(() => undefined);
                  }}
                />
              </>
            ) : null}
          </Card>
        </FadeSlideIn>

        <View style={{ alignItems: "center", gap: 4, marginTop: spacing.xs }}>
          <Text style={[typography.fine, { color: colors.onSurfaceMuted }]}>
            Booking is FREE. No payments are taken in this app.
          </Text>
          <Text style={[typography.fine, { color: colors.onSurfaceDisabled }]}>
            Karpagam Academy of Higher Education · Sports Office
          </Text>
        </View>
      </ScrollView>

      <InfoSheet
        visible={!!doc}
        title={doc?.title ?? ""}
        subtitle={doc?.subtitle}
        onClose={() => setSheet(null)}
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

      <ConfirmDialog
        visible={logoutOpen}
        title="Logout?"
        body="You will need to sign in again with your college email to book a turf."
        confirmLabel="Logout"
        cancelLabel="Stay Signed In"
        destructive
        loading={working}
        onCancel={() => setLogoutOpen(false)}
        onConfirm={() => void handleLogout()}
      />
    </Screen>
  );
}
