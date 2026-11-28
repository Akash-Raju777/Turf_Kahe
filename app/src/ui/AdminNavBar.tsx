import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Href, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, spacing, typography } from "../theme";
import type { IoniconName } from "./format";

export type AdminTabKey = "dashboard" | "bookings" | "scan" | "turfs" | "more";

const ITEMS: { key: AdminTabKey; label: string; icon: IoniconName; activeIcon: IoniconName; href: Href }[] = [
  { key: "dashboard", label: "Dashboard", icon: "grid-outline", activeIcon: "grid", href: "/(admin)" },
  { key: "bookings", label: "Bookings", icon: "calendar-outline", activeIcon: "calendar", href: "/(admin)/bookings" },
  { key: "scan", label: "Scan QR", icon: "qr-code-outline", activeIcon: "qr-code", href: "/(admin)/scanner" },
  { key: "turfs", label: "Turfs", icon: "football-outline", activeIcon: "football", href: "/(admin)/turfs" },
  { key: "more", label: "More", icon: "menu-outline", activeIcon: "menu", href: "/(admin)/settings" },
];

/**
 * Admin bottom navigation. Admin routes stay in the existing (admin) stack;
 * this bar only changes how they are presented.
 */
export function AdminNavBar({ active }: { active: AdminTabKey }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: "row",
        backgroundColor: colors.surface,
        borderTopWidth: 1,
        borderTopColor: colors.outlineVariant,
        paddingTop: spacing.xs,
        paddingBottom: Math.max(insets.bottom, spacing.sm),
      }}
    >
      {ITEMS.map((item) => {
        const selected = item.key === active;
        return (
          <Pressable
            key={item.key}
            onPress={() => router.replace(item.href)}
            accessibilityRole="tab"
            accessibilityLabel={item.label}
            accessibilityState={{ selected }}
            style={{ flex: 1, alignItems: "center", gap: 2, paddingVertical: 2 }}
          >
            <View
              style={{
                width: 44,
                height: 26,
                borderRadius: 13,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: selected ? colors.surfaceContainer : "transparent",
              }}
            >
              <Ionicons
                name={selected ? item.activeIcon : item.icon}
                size={19}
                color={selected ? colors.primary : colors.onSurfaceDisabled}
              />
            </View>
            <Text
              style={[
                typography.fine,
                {
                  fontSize: 10,
                  fontWeight: selected ? "700" : "500",
                  color: selected ? colors.primary : colors.onSurfaceMuted,
                },
              ]}
              numberOfLines={1}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
