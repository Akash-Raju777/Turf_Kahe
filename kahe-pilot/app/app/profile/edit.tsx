import { useRef, useState } from "react";
import { Text, View } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { getApi, HttpApiError } from "@/src/services/api";
import { useSession } from "@/src/auth/session";
import { displayNameProblem, normaliseWhitespace } from "@/src/validation/fields";
import { colors, radius, spacing, typography } from "@/src/theme";
import {
  AppBar,
  AppButton,
  Banner,
  Card,
  Divider,
  FadeSlideIn,
  InfoRow,
  Screen,
  TextField,
} from "@/src/ui";

/**
 * Students may correct their display name. Roll number, programme, department
 * and admission year are verified identity details and stay read-only here.
 */
export default function EditProfile() {
  const router = useRouter();
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/profile");
  };
  const { state, refreshSession } = useSession();
  const user = state.status === "authenticated" ? state.session.user : null;

  const [draftName, setDraftName] = useState<string | null>(null);
  const name = draftName ?? user?.name ?? "";
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [serverNameError, setServerNameError] = useState("");
  const saveInProgress = useRef(false);
  const nameError = serverNameError || (nameTouched ? displayNameProblem(name) ?? undefined : undefined);

  if (state.status === "loading") return null;
  if (!user) return <Redirect href="/(tabs)/profile" />;
  if (user.role !== "student") return <Redirect href="/(admin)/settings" />;

  const save = async () => {
    if (saveInProgress.current) return;
    const problem = displayNameProblem(name);
    setNameTouched(true);
    if (problem) return;
    saveInProgress.current = true;
    setSaving(true);
    setError("");
    try {
      await getApi().updateStudentProfile({ name: normaliseWhitespace(name) });
      await refreshSession();
      goBack();
    } catch (e) {
      if (e instanceof HttpApiError && e.fieldErrors.name) {
        setNameTouched(true);
        setServerNameError(e.fieldErrors.name);
        setError("");
      } else {
        setError(e instanceof Error ? e.message : "Could not save your profile.");
      }
    } finally {
      saveInProgress.current = false;
      setSaving(false);
    }
  };

  return (
    <Screen
      keyboard
      statusBar="dark-content"
      header={<AppBar title="Edit Profile" subtitle="Update the details we have on file" onBack={goBack} />}
    >
      <View style={{ paddingTop: spacing.md, gap: spacing.lg }}>
        {error ? <Banner tone="error" message={error} /> : null}

        <FadeSlideIn offset={12}>
        <Card style={{ gap: spacing.lg }}>
          <TextField
            label="Full Name"
            value={name}
            onChangeText={(value) => {
              setDraftName(value);
              setNameTouched(true);
              setServerNameError("");
            }}
            placeholder="Your full name"
            icon="person-outline"
            error={nameError}
            autoCapitalize="words"
            editable={!saving}
          />
          <Text style={[typography.fine, { color: colors.onSurfaceMuted, lineHeight: 16 }]}>
            Use the name printed on your college record. The sports office sees this name on bookings.
          </Text>
        </Card>
        </FadeSlideIn>

        <FadeSlideIn delay={70} offset={12}>
        <Card padded={false} flat style={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.sm }}>
          <InfoRow label="Roll Number" value={user.rollNumber ?? user.studentId ?? "Not set"} icon="id-card-outline" />
          <Divider />
          <InfoRow label="Programme" value={user.programmeName ?? "Not set"} icon="school-outline" />
          <Divider />
          <InfoRow label="Department" value={user.department ?? "Not set"} icon="business-outline" />
          <Divider />
          <InfoRow
            label="Admission Year"
            value={user.admissionYear ? String(user.admissionYear) : "Not set"}
            icon="calendar-outline"
          />
        </Card>
        </FadeSlideIn>

        <FadeSlideIn delay={140} offset={12}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-start",
            gap: spacing.sm,
            backgroundColor: colors.background,
            borderRadius: radius.md,
            padding: spacing.md,
          }}
        >
          <Ionicons name="lock-closed-outline" size={15} color={colors.primary} style={{ marginTop: 1 }} />
          <Text style={[typography.bodySm, { color: colors.onSurfaceMuted, flex: 1, lineHeight: 18 }]}>
            Roll number, programme, department and admission year are verified details. To change them,
            contact KAHE administration — they will verify and update your record.
          </Text>
        </View>
        </FadeSlideIn>

        <FadeSlideIn delay={200} offset={12}>
          <AppButton
            label="Save Changes"
            onPress={() => void save()}
            loading={saving}
            disabled={saving || !!displayNameProblem(name) || normaliseWhitespace(name) === user.name}
          />
        </FadeSlideIn>
      </View>
    </Screen>
  );
}
