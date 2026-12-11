import { useCallback, useEffect, useState } from "react";
import { Animated, Pressable, SectionList, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import Reanimated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { getApi } from "@/src/services/api";
import { useSession } from "@/src/auth/session";
import { Notification as AppNotification } from "@/src/types";
import { colors, motion, radius, shadows, spacing, typography } from "@/src/theme";
import {
  AppBar,
  AppButton,
  Banner,
  EmptyState,
  ErrorState,
  FadeSlideIn,
  IconButton,
  InfoSheet,
  Screen,
  Skeleton,
  notificationIcon,
  staggerDelay,
  timeAgo,
  usePressScale,
  usePullToRefresh,
  useReducedMotion,
} from "@/src/ui";

type Tone = "success" | "danger" | "warning" | "info" | "mint";

function toneFor(type: AppNotification["type"]): Tone {
  switch (type) {
    case "booking_confirmed":
    case "suspension_ended":
      return "success";
    case "booking_cancelled":
    case "suspension_started":
      return "danger";
    case "slot_blocked":
      return "warning";
    case "booking_moved":
      return "info";
    default:
      return "mint";
  }
}

const TONE_COLORS: Record<Tone, { bg: string; fg: string }> = {
  success: { bg: colors.successSoft, fg: colors.success },
  danger: { bg: colors.errorSoft, fg: colors.error },
  warning: { bg: colors.warningSoft, fg: colors.warn },
  info: { bg: colors.infoSoft, fg: colors.info },
  mint: { bg: colors.surfaceContainer, fg: colors.primary },
};

type Section = { title: string; data: AppNotification[] };

/** Groups updates into Today / Yesterday / Earlier without any date library. */
function sectionsFor(items: AppNotification[]): Section[] {
  const startOfDay = (date: Date) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const today = startOfDay(new Date());

  const buckets: Record<string, AppNotification[]> = {
    Today: [],
    Yesterday: [],
    Earlier: [],
  };

  for (const item of items) {
    const days = Math.round((today - startOfDay(new Date(item.createdAt))) / 86_400_000);
    const key = days <= 0 ? "Today" : days === 1 ? "Yesterday" : "Earlier";
    buckets[key].push(item);
  }

  return ["Today", "Yesterday", "Earlier"]
    .filter((title) => buckets[title].length > 0)
    .map((title) => ({ title, data: buckets[title] }));
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

function NotificationRow({
  item,
  onPress,
}: {
  item: AppNotification;
  onPress: () => void;
}) {
  const { scale, onPressIn, onPressOut } = usePressScale(motion.pressScaleSoft);
  const tone = TONE_COLORS[toneFor(item.type)];
  const reduced = useReducedMotion();
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (!item.read && !reduced) {
      pulse.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 1400 }),
          withTiming(0, { duration: 1400 })
        ),
        -1,
        false
      );
    }
    return () => {
      pulse.value = 0;
    };
  }, [item.read, reduced, pulse]);

  const pulseStyle = useAnimatedStyle(() => ({
    opacity: 0.6 + pulse.value * 0.4,
    transform: [{ scale: 1 + pulse.value * 0.15 }],
  }));

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityRole="button"
      accessibilityLabel={`${item.title}. ${item.body}. ${item.read ? "Read" : "Unread"}`}
      style={{
        flexDirection: "row",
        gap: spacing.md,
        backgroundColor: item.read ? colors.surface : colors.infoSoft,
        borderRadius: radius.lg,
        padding: spacing.lg,
        overflow: "hidden",
        ...shadows.sm,
        transform: [{ scale }],
      }}
    >
      {/* Unread accent: a quiet green edge, not a badge. */}
      {!item.read ? (
        <View
          style={{
            position: "absolute",
            left: 0,
            top: spacing.md,
            bottom: spacing.md,
            width: 3,
            borderTopRightRadius: 2,
            borderBottomRightRadius: 2,
            backgroundColor: colors.primary,
          }}
        />
      ) : null}

      <View
        style={{
          width: 42,
          height: 42,
          borderRadius: 14,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: tone.bg,
        }}
      >
        <Ionicons name={notificationIcon(item.type)} size={19} color={tone.fg} />
      </View>

      <View style={{ flex: 1, gap: 3, minWidth: 0 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
          <Text
            style={[
              typography.titleMd,
              { color: colors.onSurface, flex: 1, fontWeight: item.read ? "500" : "600" },
            ]}
            numberOfLines={1}
          >
            {item.title}
          </Text>
          {!item.read ? (
            <Reanimated.View
              style={[{ width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary }, pulseStyle]}
            />
          ) : (
            <Ionicons name="chevron-forward" size={15} color={colors.onSurfaceDisabled} />
          )}
        </View>

        <Text
          style={[typography.bodySm, { color: colors.onSurfaceVariant, lineHeight: 19 }]}
          numberOfLines={2}
        >
          {item.body}
        </Text>

        <Text
          style={[
            typography.fine,
            { color: colors.onSurfaceMuted, marginTop: 2, fontVariant: ["tabular-nums"] },
          ]}
        >
          {timeAgo(item.createdAt)}
        </Text>
      </View>
    </AnimatedPressable>
  );
}

export default function Notifications() {
  const router = useRouter();
  const { state } = useSession();
  // Notifications are sign-in data: guests browse read-only screens without pull.
  const isGuest = state.status === "guest";
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<AppNotification | null>(null);

  const load = useCallback(async () => {
    try {
      setItems(await getApi().getNotifications());
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load notifications.");
    } finally {
      setLoading(false);
    }
  }, []);

  const { refresh, refreshControl } = usePullToRefresh(load);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const openNotification = async (notification: AppNotification) => {
    setSelected(notification);
    if (notification.read) return;
    setItems((current) =>
      current.map((item) => (item.id === notification.id ? { ...item, read: true } : item))
    );
    try {
      await getApi().markNotificationRead(notification.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not mark this update as read.");
      setItems((current) =>
        current.map((item) => (item.id === notification.id ? { ...item, read: false } : item))
      );
    }
  };

  const unread = items.filter((item) => !item.read).length;
  const sections = sectionsFor(items);

  const header = (
    <AppBar
      title="Notifications"
      subtitle={
        unread > 0
          ? `${unread} unread update${unread === 1 ? "" : "s"}`
          : items.length > 0
            ? "You're up to date"
            : "Booking updates appear here"
      }
      right={
        <IconButton
          name="refresh"
          accessibilityLabel="Refresh notifications"
          onPress={() => void refresh()}
        />
      }
    />
  );

  const selectedTone = selected ? TONE_COLORS[toneFor(selected.type)] : null;

  return (
    <Screen scroll={false} padded={false}>
      {loading ? (
        <View style={{ flex: 1 }}>
          {header}
          <View style={{ padding: spacing.page, gap: spacing.md }}>
          {[0, 1, 2, 3].map((index) => (
            <View
              key={index}
              style={{
                flexDirection: "row",
                gap: spacing.md,
                backgroundColor: colors.surface,
                borderRadius: radius.lg,
                padding: spacing.lg,
                ...shadows.sm,
              }}
            >
              <Skeleton height={42} width={42} style={{ borderRadius: 14 }} />
              <View style={{ flex: 1, gap: spacing.sm }}>
                <Skeleton height={13} width="55%" />
                <Skeleton height={11} width="85%" />
                <Skeleton height={10} width="30%" />
              </View>
            </View>
          ))}
          </View>
        </View>
      ) : (
        <SectionList
          sections={sections}
          refreshControl={isGuest ? undefined : refreshControl}
          keyExtractor={(item) => item.id}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={{
            paddingHorizontal: spacing.page,
            paddingBottom: spacing.huge,
            flexGrow: 1,
          }}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <>
              <View style={{ marginHorizontal: -spacing.page }}>{header}</View>
              {error && items.length > 0 ? (
                <Banner tone="error" message={error} style={{ marginBottom: spacing.md }} />
              ) : null}
            </>
          }
          renderSectionHeader={({ section }) => (
            <Text
              style={[
                typography.labelSm,
                {
                  color: colors.onSurfaceMuted,
                  letterSpacing: 1.2,
                  textTransform: "uppercase",
                  marginTop: spacing.lg,
                  marginBottom: spacing.sm,
                },
              ]}
            >
              {section.title}
            </Text>
          )}
          renderItem={({ item, index }) => (
            <FadeSlideIn delay={staggerDelay(index, 40)} offset={10}>
              <View style={{ marginBottom: spacing.sm }}>
                <NotificationRow item={item} onPress={() => void openNotification(item)} />
              </View>
            </FadeSlideIn>
          )}
          ListEmptyComponent={
            error ? (
              <ErrorState
                title="Notifications unavailable"
                message={error}
                onRetry={() => void refresh()}
              />
            ) : (
              <EmptyState
                icon="notifications-off-outline"
                title="You're all caught up"
                body="Booking confirmations, changes and reminders will appear here."
              />
            )
          }
        />
      )}

      <InfoSheet
        visible={selected !== null}
        title={selected?.title ?? "Notification"}
        subtitle={selected ? timeAgo(selected.createdAt) : undefined}
        onClose={() => setSelected(null)}
      >
        {selected && selectedTone ? (
          <View style={{ gap: spacing.lg }}>
            <View style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}>
              <View
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 14,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: selectedTone.bg,
                }}
              >
                <Ionicons
                  name={notificationIcon(selected.type)}
                  size={19}
                  color={selectedTone.fg}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[typography.labelSm, { color: colors.onSurfaceMuted, letterSpacing: 1 }]}>
                  BOOKING UPDATE
                </Text>
                <Text
                  style={[
                    typography.bodySm,
                    { color: colors.onSurfaceMuted, fontVariant: ["tabular-nums"], marginTop: 2 },
                  ]}
                >
                  {timeAgo(selected.createdAt)}
                </Text>
              </View>
            </View>

            <Text style={[typography.bodyMd, { color: colors.onSurface, lineHeight: 23 }]}>
              {selected.body}
            </Text>

            {selected.bookingId ? (
              <AppButton
                label="View Booking"
                iconRight="arrow-forward"
                onPress={() => {
                  const id = selected.bookingId;
                  if (!id) return;
                  setSelected(null);
                  router.push({ pathname: "/booking/[id]", params: { id } });
                }}
              />
            ) : null}
          </View>
        ) : null}
      </InfoSheet>
    </Screen>
  );
}
