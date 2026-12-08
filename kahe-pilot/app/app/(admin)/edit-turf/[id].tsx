import { useEffect, useState } from "react";
import { Image, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { getApi } from "@/src/services/api";
import { AMENITY_OPTIONS } from "@/src/config";
import { Turf } from "@/src/types";
import { colors, radius, spacing, typography } from "@/src/theme";
import {
  AdminHeader,
  AppButton,
  Banner,
  Card,
  Chip,
  ErrorState,
  FadeSlideIn,
  PHOTO_OPTIONS,
  Screen,
  SectionHeader,
  TextField,
  WEEKDAY_LABELS,
} from "@/src/ui";

export default function EditTurf() {
  const router = useRouter();
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(admin)/turfs");
  };
  const params = useLocalSearchParams();
  const id = typeof params.id === "string" ? params.id : "";
  const [turf, setTurf] = useState<Turf | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [sports, setSports] = useState<string[]>([]);
  const [amenities, setAmenities] = useState<string[]>([]);
  const [openDays, setOpenDays] = useState<number[]>([]);
  const [enabled, setEnabled] = useState(true);
  const [photoKey, setPhotoKey] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const loaded = await getApi().getTurf(id);
        if (!active) return;
        if (!loaded) throw new Error("This turf could not be found.");
        setTurf(loaded);
        setName(loaded.name);
        setDescription(loaded.description ?? "");
        setSports([...loaded.sports]);
        // Only the canonical amenities are editable, in canonical order.
        setAmenities(AMENITY_OPTIONS.filter((option) => (loaded.amenities ?? []).includes(option)));
        setOpenDays([...loaded.openDays]);
        setEnabled(loaded.enabled);
        setPhotoKey(loaded.photoUrl?.startsWith("asset:") ? loaded.photoUrl.slice(6) : "");
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Could not load this turf.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  const toggleIn = (list: string[], value: string) =>
    list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

  const save = async () => {
    setError("");
    setNotice("");
    if (name.trim().length < 2) {
      setError("Give the turf a name of at least 2 characters.");
      return;
    }
    if (sports.length === 0) {
      setError("Keep at least one sport available on this turf.");
      return;
    }
    if (openDays.length === 0) {
      setError("Select at least one open day.");
      return;
    }
    setSaving(true);
    try {
      await getApi().updateTurf(id, {
        name: name.trim(),
        description: description.trim(),
        sports,
        amenities,
        openDays: [...openDays].sort((a, b) => a - b),
        enabled,
        photoUrl: photoKey ? `asset:${photoKey}` : undefined,
      });
      setNotice("Turf details saved.");
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save turf changes.");
    } finally {
      setSaving(false);
    }
  };

  const header = <AdminHeader title="Edit Turf" eyebrow="TURF SETTINGS" onBack={goBack} subtitle={turf?.name} />;

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.surfaceTint }}>
        <Screen header={header}>
          <Text style={[typography.bodyMd, { color: colors.onSurfaceMuted, paddingTop: spacing.lg }]}>
            Loading turf…
          </Text>
        </Screen>
      </View>
    );
  }

  if (!turf) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.surfaceTint }}>
        <Screen header={header}>
          <ErrorState title="Turf unavailable" message={error} onRetry={goBack} retryLabel="Go back" />
        </Screen>
      </View>
    );
  }

  return (
    <Screen
      header={header}
      footer={
        <View style={{ gap: spacing.sm }}>
          <AppButton label="Save Changes" onPress={() => void save()} loading={saving} icon="checkmark" editable />
          <AppButton label="Cancel" variant="ghost" onPress={goBack} disabled={saving} />
        </View>
      }
    >
      <View style={{ paddingTop: spacing.lg, gap: spacing.lg }}>
        {notice ? <Banner tone="success" message={notice} /> : null}
        {error ? <Banner tone="error" message={error} /> : null}

        <FadeSlideIn offset={12}>
        <Card>
          <SectionHeader title="Cover Photo" caption="Use supplied campus turf imagery" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
            {PHOTO_OPTIONS.map((option) => {
              const selected = photoKey === option.key;
              return (
                <Pressable
                  key={option.key}
                  onPress={() => setPhotoKey(option.key)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={option.label}
                  style={({ pressed }) => ({
                    borderRadius: radius.md,
                    borderWidth: 2,
                    borderColor: selected ? colors.primary : "transparent",
                    overflow: "hidden",
                    opacity: pressed ? 0.9 : 1,
                  })}
                >
                  <Image source={option.source} style={{ width: 108, height: 74 }} resizeMode="cover" />
                  {selected ? (
                    <View
                      style={{
                        position: "absolute",
                        top: 5,
                        right: 5,
                        width: 20,
                        height: 20,
                        borderRadius: 10,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: colors.primary,
                      }}
                    >
                      <Ionicons name="checkmark" size={13} color={colors.onPrimary} />
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>
          <Text style={[typography.fine, { color: colors.onSurfaceMuted, marginTop: spacing.sm }]}>
            Photos are chosen from the approved campus image set. Image upload is not part of Phase 1.
          </Text>
        </Card>
        </FadeSlideIn>

        <FadeSlideIn delay={70} offset={12}>
        <Card>
          <SectionHeader title="Turf Details" />
          <View style={{ gap: spacing.md }}>
            <TextField
              label="Turf name"
              value={name}
              onChangeText={setName}
              placeholder="e.g. Turf 1"
              autoCapitalize="words"
              editable={!saving}
              editableAccent
            />
            <TextField
              label="Description"
              value={description}
              onChangeText={setDescription}
              placeholder="Short description shown to students"
              multiline
              autoCapitalize="sentences"
              editable={!saving}
              editableAccent
            />
          </View>
        </Card>
        </FadeSlideIn>

        <FadeSlideIn delay={140} offset={12}>
        <Card>
          <SectionHeader title="Available Sports" caption="Only the sports assigned to this turf" />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            {turf.sports.map((sport) => (
              <Chip
                key={sport}
                label={sport}
                selected={sports.includes(sport)}
                onPress={() => setSports((current) => toggleIn(current, sport))}
                editable
              />
            ))}
          </View>
        </Card>
        </FadeSlideIn>

        <FadeSlideIn delay={200} offset={12}>
        <Card>
          <SectionHeader title="Facilities & Amenities" />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            {AMENITY_OPTIONS.map((amenity) => (
              <Chip
                key={amenity}
                label={amenity}
                selected={amenities.includes(amenity)}
                onPress={() => setAmenities((current) => toggleIn(current, amenity))}
                editable
              />
            ))}
          </View>
        </Card>
        </FadeSlideIn>

        <FadeSlideIn delay={260} offset={12}>
        <Card>
          <SectionHeader title="Opening Days" />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {WEEKDAY_LABELS.map((label, index) => (
              <Chip
                key={label}
                label={label}
                selected={openDays.includes(index)}
                onPress={() =>
                  setOpenDays((current) =>
                    current.includes(index)
                      ? current.filter((day) => day !== index)
                      : [...current, index]
                  )
                }
                editable
              />
            ))}
          </View>
        </Card>
        </FadeSlideIn>

        <FadeSlideIn delay={320} offset={12}>
        <Card>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
            <View style={{ flex: 1 }}>
              <Text style={[typography.titleMd, { color: colors.editable }]}>Turf active for booking</Text>
              <Text style={[typography.bodySm, { color: colors.onSurfaceMuted, marginTop: 2 }]}>
                Disable to pause all new student bookings.
              </Text>
            </View>
            <Switch
              value={enabled}
              onValueChange={setEnabled}
              trackColor={{ false: colors.disabled, true: colors.editable }}
              thumbColor={colors.surface}
              accessibilityLabel="Turf active for booking"
            />
          </View>
        </Card>
        </FadeSlideIn>
      </View>
    </Screen>
  );
}
