import type { ComponentProps, ReactElement } from "react";
import { Redirect, Tabs } from "expo-router";
import { StyleSheet, Text, View, type ColorValue } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { colors, radius, typography } from "@/src/theme";
import { useSession } from "@/src/auth/session";
import { useEffect } from "react";

type IconName = ComponentProps<typeof Ionicons>["name"];

function TabBarIcon({
  active,
  inactive,
  focused,
}: {
  active: IconName;
  inactive: IconName;
  focused: boolean;
}) {
  const scale = useSharedValue(focused ? 1 : 0.92);
  const indicatorScale = useSharedValue(focused ? 1 : 0);

  useEffect(() => {
    scale.value = withSpring(focused ? 1 : 0.92, {
      damping: 15,
      stiffness: 180,
    });
    indicatorScale.value = withTiming(focused ? 1 : 0, {
      duration: 240,
    });
  }, [focused, scale, indicatorScale]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const indicatorStyle = useAnimatedStyle(() => ({
    opacity: indicatorScale.value,
    transform: [{ scale: indicatorScale.value }],
  }));

  return (
    <View style={styles.icon}>
      <Animated.View style={[styles.indicator, indicatorStyle]} />
      <Animated.View style={iconStyle}>
        <Ionicons
          name={focused ? active : inactive}
          size={22}
          color={focused ? colors.primary : colors.onSurfaceMuted}
        />
      </Animated.View>
    </View>
  );
}

function tabIcon(active: IconName, inactive: IconName) {
  return function TabIcon({ focused }: { focused: boolean }): ReactElement {
    return <TabBarIcon active={active} inactive={inactive} focused={focused} />;
  };
}

/**
 * Label clipped to its own column (DESIGN_SPEC.md §3.10): one line with a tail
 * ellipsis and a 1.3× cap on system font scaling, so four labels can never
 * overlap at 360 px even with large accessibility text sizes.
 */
function tabLabel(title: string) {
  return function TabLabel({ focused, color }: { focused: boolean; color: ColorValue }): ReactElement {
    return (
      <Text
        numberOfLines={1}
        ellipsizeMode="tail"
        maxFontSizeMultiplier={1.3}
        style={[typography.labelTab, { color: focused ? colors.primary : color, textAlign: "center" }]}
      >
        {title}
      </Text>
    );
  };
}

export default function TabsLayout() {
  const { state } = useSession();
  const safeAreaInsets = useSafeAreaInsets();
  if (state.status === "loading") return null;
  // Guests are a first-class state: they browse the same tabs read-only. Only a
  // truly signed-out or failed session goes back to Login.
  if (state.status === "error" || state.status === "unauthenticated") {
    return <Redirect href="/(auth)/login" />;
  }
  if (state.status === "authenticated" && state.session.user.role === "admin") {
    return <Redirect href="/(admin)" />;
  }
  // An unverified account is not a fully registered student yet.
  if (state.status === "authenticated" && state.session.user.emailVerified === false) {
    return <Redirect href="/(auth)/verify-email" />;
  }

  return (
    <Tabs
      detachInactiveScreens
      safeAreaInsets={safeAreaInsets}
      screenOptions={{
        headerShown: false,
        animation: "none",
        sceneStyle: { backgroundColor: colors.background },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.onSurfaceMuted,
        tabBarHideOnKeyboard: true,
        // §3.10: each tab gets an equal, shrinkable column so four labels fit
        // at 360 px instead of overflowing their allotted width.
        tabBarItemStyle: { flex: 1, minWidth: 0 },
        tabBarStyle: {
          borderTopWidth: 1,
          borderTopColor: colors.outlineVariant,
          backgroundColor: colors.surface,
          minHeight: 56,
          paddingTop: 6,
          elevation: 0,
        },
        tabBarLabelStyle: {
          fontSize: typography.labelTab.fontSize,
          lineHeight: typography.labelTab.lineHeight,
          fontWeight: typography.labelTab.fontWeight,
          letterSpacing: typography.labelTab.letterSpacing,
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Home", tabBarIcon: tabIcon("home", "home-outline"), tabBarLabel: tabLabel("Home") }}
      />
      <Tabs.Screen
        name="bookings"
        options={{
          title: "Bookings",
          tabBarIcon: tabIcon("calendar", "calendar-outline"),
          tabBarLabel: tabLabel("Bookings"),
        }}
      />
      <Tabs.Screen
        name="notifications"
        options={{
          title: "Notifications",
          tabBarIcon: tabIcon("notifications", "notifications-outline"),
          tabBarLabel: tabLabel("Notifications"),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: tabIcon("person", "person-outline"),
          tabBarLabel: tabLabel("Profile"),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  icon: {
    width: 48,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  indicator: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: radius.full,
    backgroundColor: colors.badgeBg,
  },
});
