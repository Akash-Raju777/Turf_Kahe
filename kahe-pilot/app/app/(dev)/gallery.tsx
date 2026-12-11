import { useState } from "react";
import { Redirect, useRouter } from "expo-router";
import { View } from "react-native";
import {
  AppBar,
  AppButton,
  Avatar,
  Banner,
  Bullet,
  Card,
  Checkbox,
  Chip,
  EmptyState,
  ErrorState,
  FadeSlideIn,
  IconButton,
  InfoRow,
  MenuRow,
  Pill,
  ProgressBar,
  Screen,
  SearchField,
  SectionHeader,
  Skeleton,
  SlotCard,
  StatTile,
  SuccessMark,
  Text,
  TextField,
} from "@/src/ui";
import { colors, radius, spacing, typography } from "@/src/theme";

/**
 * Design-system gallery (DESIGN_SPEC.md §9.5).
 *
 * DEVELOPMENT ONLY: registered as a normal route so it is reachable from the
 * dev menu, but every release build redirects to "/" the moment it mounts, so
 * students never see it. It renders the shared components from `src/ui` — no
 * data layer, no session, no writes.
 */
export default function Gallery() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [errorText, setErrorText] = useState("");
  const [search, setSearch] = useState("");
  const [checked, setChecked] = useState(true);
  const [chip, setChip] = useState("Football");
  const [slot, setSlot] = useState("18:00");

  if (!__DEV__) return <Redirect href="/" />;

  const noop = () => undefined;

  const typeRows: [string, keyof typeof typography][] = [
    ["display", "display"],
    ["headlineLg", "headlineLg"],
    ["headlineMd", "headlineMd"],
    ["titleLg", "titleLg"],
    ["titleMd", "titleMd"],
    ["bodyLg", "bodyLg"],
    ["bodyMd", "bodyMd"],
    ["bodySm", "bodySm"],
    ["labelLg", "labelLg"],
    ["labelMd", "labelMd"],
    ["labelSm", "labelSm"],
    ["fine", "fine"],
  ];

  const swatches: [string, string][] = [
    ["primary", colors.primary],
    ["primaryDark", colors.primaryDark],
    ["primaryAccent", colors.primaryAccent],
    ["primaryDeep", colors.primaryDeep],
    ["background", colors.background],
    ["surface", colors.surface],
    ["surfaceContainer", colors.surfaceContainer],
    ["onSurface", colors.onSurface],
    ["onSurfaceMuted", colors.onSurfaceMuted],
    ["outlineVariant", colors.outlineVariant],
    ["success", colors.success],
    ["warn", colors.warn],
    ["error", colors.error],
    ["info", colors.info],
  ];

  return (
    <Screen
      header={
        <AppBar
          title="Design gallery"
          subtitle="Component reference"
          onBack={() => router.back()}
        />
      }
      padded
    >
      <View style={{ gap: spacing.xxl, paddingTop: spacing.lg, paddingBottom: spacing.xxxl }}>
        <FadeSlideIn>
          <SectionHeader title="Colour" caption="Tokens from src/theme.ts" />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            {swatches.map(([name, value]) => (
              <View
                key={name}
                style={{
                  width: 104,
                  borderRadius: radius.md,
                  overflow: "hidden",
                  backgroundColor: colors.surface,
                  borderWidth: 1,
                  borderColor: colors.outlineVariant,
                }}
              >
                <View style={{ height: 52, backgroundColor: value }} />
                <View style={{ padding: spacing.sm, gap: 2 }}>
                  <Text style={[typography.fine, { color: colors.onSurface }]} numberOfLines={1}>
                    {name}
                  </Text>
                  <Text
                    style={[typography.fine, { color: colors.onSurfaceMuted }]}
                    numberOfLines={1}
                  >
                    {value}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </FadeSlideIn>

        <FadeSlideIn delay={40}>
          <SectionHeader title="Type" caption="Inter 400 / 600 / 700" />
          <Card style={{ gap: spacing.md }}>
            {typeRows.map(([label, key]) => (
              <View key={label} style={{ gap: 2 }}>
                <Text style={[typography.fine, { color: colors.onSurfaceMuted }]}>{label}</Text>
                <Text style={[typography[key], { color: colors.onSurface }]}>
                  Book your turf today
                </Text>
              </View>
            ))}
            <View style={{ gap: 2 }}>
              <Text style={[typography.fine, { color: colors.onSurfaceMuted }]}>
                tabular-nums
              </Text>
              <Text
                style={[
                  typography.titleMd,
                  { color: colors.onSurface, fontVariant: ["tabular-nums"] },
                ]}
              >
                18:00 – 19:00 · #KAHE-0421
              </Text>
            </View>
          </Card>
        </FadeSlideIn>

        <FadeSlideIn delay={80}>
          <SectionHeader title="Buttons" caption="52 md · 48 sm" />
          <Card style={{ gap: spacing.sm }}>
            <AppButton label="Primary" onPress={noop} />
            <AppButton label="Secondary" variant="secondary" onPress={noop} />
            <AppButton label="Outline" variant="outline" onPress={noop} />
            <AppButton label="Ghost" variant="ghost" onPress={noop} />
            <AppButton label="Danger" variant="danger" onPress={noop} />
            <AppButton label="Danger outline" variant="dangerOutline" onPress={noop} />
            <AppButton label="With icon" icon="calendar" iconRight="arrow-forward" onPress={noop} />
            <AppButton label="Loading" loading onPress={noop} />
            <AppButton label="Disabled" disabled onPress={noop} />
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <AppButton label="Small" size="sm" onPress={noop} style={{ flex: 1 }} />
              <AppButton label="Small" size="sm" variant="outline" onPress={noop} style={{ flex: 1 }} />
            </View>
            <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "center" }}>
              <IconButton name="notifications-outline" accessibilityLabel="Notifications" onPress={noop} />
              <IconButton
                name="notifications"
                accessibilityLabel="Notifications, unread"
                badge
                onPress={noop}
              />
              <IconButton name="heart" accessibilityLabel="Favourite" tone="soft" onPress={noop} />
              <Avatar name="Arun Kumar" size={44} />
              <Avatar name="KAHE Admin" size={44} tone="green" />
            </View>
          </Card>
        </FadeSlideIn>

        <FadeSlideIn delay={120}>
          <SectionHeader title="Pills, chips and badges" />
          <Card style={{ gap: spacing.sm }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              <Pill label="Open" tone="success" />
              <Pill label="Pending" tone="warning" />
              <Pill label="Cancelled" tone="danger" />
              <Pill label="Confirmed" tone="info" />
              <Pill label="Draft" tone="neutral" />
              <Pill label="Admin" tone="dark" icon="shield-checkmark-outline" />
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              {["Football", "Cricket", "Basketball"].map((label) => (
                <Chip
                  key={label}
                  label={label}
                  selected={chip === label}
                  onPress={() => setChip(label)}
                />
              ))}
            </View>
            <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "center" }}>
              <StatTile icon="football-outline" value="3" label="Turfs" />
              <View style={{ flex: 1 }}>
                <ProgressBar value={0.6} />
              </View>
            </View>
            <Bullet>Booking is free for verified KAHE students.</Bullet>
          </Card>
        </FadeSlideIn>

        <FadeSlideIn delay={160}>
          <SectionHeader title="Fields" caption="52 high · radius 12" />
          <Card style={{ gap: spacing.md }}>
            <TextField
              label="Full name"
              value={text}
              onChangeText={setText}
              placeholder="Enter your name"
              icon="person-outline"
            />
            <TextField
              label="Email"
              value={errorText}
              onChangeText={setErrorText}
              placeholder="name@kahedu.edu.in"
              error={errorText ? "Use your @kahedu.edu.in college email." : undefined}
              hint="Only college addresses can book."
            />
            <SearchField value={search} onChangeText={setSearch} placeholder="Search students" />
            <Checkbox checked={checked} onChange={setChecked} label="Remember this device" />
          </Card>
        </FadeSlideIn>

        <FadeSlideIn delay={200}>
          <SectionHeader title="Slots" caption="64 high · selected uses info wash" />
          <View style={{ gap: spacing.sm }}>
            <SlotCard
              startTime="18:00"
              endTime="19:00"
              status="available"
              selected={slot === "18:00"}
              onPress={() => setSlot("18:00")}
            />
            <SlotCard
              startTime="19:00"
              endTime="20:00"
              status="available"
              selected={slot === "19:00"}
              onPress={() => setSlot("19:00")}
            />
            <SlotCard startTime="20:00" endTime="21:00" status="booked" onPress={noop} />
            <SlotCard
              startTime="21:00"
              endTime="22:00"
              status="blocked"
              reason="Maintenance"
              onPress={noop}
            />
            <SlotCard startTime="17:00" endTime="18:00" status="past" onPress={noop} />
          </View>
        </FadeSlideIn>

        <FadeSlideIn delay={240}>
          <SectionHeader title="Rows and surfaces" />
          <Card padded={false} flat style={{ overflow: "hidden" }}>
            <InfoRow label="Price" value="No booking fee" icon="pricetag-outline" emphasis />
            <InfoRow label="Date" value="Sat, 12 Dec" icon="calendar-outline" />
            <InfoRow label="Time" value="18:00 – 19:00" icon="time-outline" />
          </Card>
          <Card padded={false} flat style={{ overflow: "hidden", marginTop: spacing.sm }}>
            <MenuRow
              icon="create-outline"
              label="Edit Profile"
              description="Update your display name"
              onPress={noop}
            />
            <MenuRow icon="log-out-outline" label="Logout" tone="danger" onPress={noop} />
          </Card>
          <Card tone="mint" flat style={{ marginTop: spacing.sm }}>
            <Text style={[typography.titleMd, { color: colors.primary, marginBottom: spacing.xs }]}>
              Good to know
            </Text>
            <Bullet>One fixed hourly slot per student per day.</Bullet>
            <Bullet>Cancellations reopen the slot instantly.</Bullet>
          </Card>
        </FadeSlideIn>

        <FadeSlideIn delay={280}>
          <SectionHeader title="States" caption="Banners, skeletons, empty and error" />
          <View style={{ gap: spacing.sm }}>
            <Banner tone="success" message="Booking confirmed." />
            <Banner tone="error" message="That slot was just booked. Pick another time." />
            <Banner tone="info" message="Bookings open 7 days ahead." />
            <Banner tone="warning" message="You've reached your booking limit for today." />
            <Skeleton height={96} style={{ borderRadius: radius.lg }} />
            <Skeleton height={18} width="60%" />
            <EmptyState
              icon="calendar-outline"
              title="Nothing booked yet"
              body="When you book a slot it will show up here."
              actionLabel="Browse turfs"
              onAction={noop}
            />
            <ErrorState title="We couldn't load this right now." onRetry={noop} />
            <View style={{ alignItems: "center", paddingVertical: spacing.lg }}>
              <SuccessMark size={72} />
              <Text style={[typography.titleMd, { color: colors.onSurface, marginTop: spacing.sm }]}>
                Booking confirmed
              </Text>
            </View>
          </View>
        </FadeSlideIn>
      </View>
    </Screen>
  );
}
