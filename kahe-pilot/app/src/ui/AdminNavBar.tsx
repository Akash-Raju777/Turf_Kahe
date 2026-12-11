import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Href, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, layout, radius, spacing, typography } from "../theme";
import type { IoniconName } from "./format";

export type AdminTabKey = "dashboard" | "bookings" | "turfs" | "more";

const ITEMS: { key: AdminTabKey; label: string; icon: IoniconName; activeIcon: IoniconName; href: Href }[] = [
  { key: "dashboard", label: "Dashboard", icon: "grid-outline", activeIcon: "grid", href: "/(admin)" },
  { key: "bookings", label: "Bookings", icon: "calendar-outline", activeIcon: "calendar", href: "/(admin)/bookings" },
  { key: "turfs", label: "Turfs", icon: "football-outline", activeIcon: "football", href: "/(admin)/turfs" },
  { key: "more", label: "More", icon: "menu-outline", activeIcon: "menu", href: "/(admin)/settings" },
];

/**
 * Staff bottom navigation (DESIGN_SPEC.md §3.10): 56 px plus the bottom
 * inset, one hairline on top, no elevation, and a label box clipped to its
 * own column so four labels can never collide at large system font sizes.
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
        elevation: 0,
        minHeight: layout.tabBarHeight,
        paddingTop: 6,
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
            style={{ flex: 1, minWidth: 0, alignItems: "center", gap: 2 }}
          >
            <View
              style={{
                width: 48,
                height: 28,
                borderRadius: radius.full,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: selected ? colors.badgeBg : "transparent",
              }}
            >
              <Ionicons
                name={selected ? item.activeIcon : item.icon}
                size={22}
                color={selected ? colors.primary : colors.onSurfaceMuted}
              />
            </View>
            <Text
              numberOfLines={1}
              ellipsizeMode="tail"
              maxFontSizeMultiplier={1.3}
              style={[
                typography.labelTab,
                { color: selected ? colors.primary : colors.onSurfaceMuted, textAlign: "center" },
              ]}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
