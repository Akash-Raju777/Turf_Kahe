import { useCallback, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { getApi } from "@/src/services/api";
import { useSession } from "@/src/auth/session";
import { Notification as AppNotification } from "@/src/types";
import { colors, radius, spacing, typography } from "@/src/theme";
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
  SkeletonCard,
  notificationIcon,
  staggerDelay,
  timeAgo,
  usePullToRefresh,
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
    setItems((current) => current.map((item) => (item.id === notification.id ? { ...item, read: true } : item)));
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

  const header = (
    <AppBar
      title="Notifications"
      subtitle={unread > 0 ? `${unread} unread update${unread === 1 ? "" : "s"}` : "You're up to date"}
      right={
        <IconButton
          name="refresh"
          accessibilityLabel="Refresh notifications"
          onPress={() => void refresh()}
        />
      }
    />
  );

  return (
    <Screen scroll={false} padded={false} header={header}>
      {loading ? (
        <View style={{ padding: spacing.page, gap: spacing.md }}>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </View>
      ) : (
        <FlatList
          data={items}
          refreshControl={isGuest ? undefined : refreshControl}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{
            padding: spacing.page,
            paddingBottom: spacing.xxxl,
            gap: spacing.sm,
            flexGrow: 1,
          }}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={error && items.length > 0 ? <Banner tone="error" message={error} /> : undefined}
          renderItem={({ item, index }) => {
            const tone = TONE_COLORS[toneFor(item.type)];
            return (
              <FadeSlideIn delay={staggerDelay(index, 45)} offset={10}>
              <Pressable
                onPress={() => void openNotification(item)}
                accessibilityRole="button"
                accessibilityLabel={`${item.title}. ${item.body}. ${item.read ? "Read" : "Unread"}`}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  gap: spacing.md,
                  backgroundColor: item.read ? colors.surface : colors.surfaceTint,
                  borderRadius: radius.lg,
                  borderWidth: 1,
                  borderColor: item.read ? colors.outlineVariant : colors.surfaceContainer,
                  padding: spacing.md,
                  opacity: pressed ? 0.9 : 1,
                })}
              >
                <View
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 13,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: tone.bg,
                  }}
                >
                  <Ionicons name={notificationIcon(item.type)} size={18} color={tone.fg} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                    <Text
                      style={[typography.titleMd, { color: colors.onSurface, flex: 1, fontSize: 14.5 }]}
                      numberOfLines={1}
                    >
                      {item.title}
                    </Text>
                    {!item.read ? (
                      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary }} />
                    ) : null}
                  </View>
                  <Text style={[typography.bodySm, { color: colors.onSurfaceVariant, marginTop: 2, lineHeight: 18 }]}>
                    {item.body}
                  </Text>
                  <Text style={[typography.fine, { color: colors.onSurfaceDisabled, marginTop: 4 }]}>
                    {timeAgo(item.createdAt)}
                  </Text>
                </View>
              </Pressable>
              </FadeSlideIn>
            );
          }}
          ListEmptyComponent={error ? (
            <ErrorState title="Notifications unavailable" message={error} onRetry={() => void refresh()} />
          ) : (
            <EmptyState
              icon="notifications-off-outline"
              title="You're all caught up"
              body="Booking confirmations, cancellations and reminders will appear here."
            />
          )}
        />
      )}
      <InfoSheet
        visible={selected !== null}
        title={selected?.title ?? "Notification"}
        subtitle={selected ? timeAgo(selected.createdAt) : undefined}
        onClose={() => setSelected(null)}
      >
        <Text style={[typography.bodyMd, { color: colors.onSurface, marginBottom: spacing.md }]}>
          {selected?.body}
        </Text>
        {selected?.bookingId ? (
          <AppButton label="View Booking" onPress={() => {
            const id = selected.bookingId;
            if (!id) return;
            setSelected(null);
            router.push({ pathname: "/booking/[id]", params: { id } });
          }} />
        ) : null}
      </InfoSheet>
    </Screen>
  );
}
