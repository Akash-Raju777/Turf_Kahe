import type { ComponentProps, ReactElement } from "react";
import { Redirect, Tabs } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, spacing } from "@/src/theme";
import { useSession } from "@/src/auth/session";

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
  return (
    <View style={[styles.icon, focused && styles.indicator]}>
      <Ionicons
        name={focused ? active : inactive}
        size={20}
        color={focused ? colors.primary : colors.onSurfaceMuted}
      />
    </View>
  );
}

function tabIcon(active: IconName, inactive: IconName) {
  return ({ focused }: { focused: boolean }): ReactElement => (
    <TabBarIcon active={active} inactive={inactive} focused={focused} />
  );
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
        sceneStyle: { backgroundColor: colors.surfaceTint },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.onSurfaceMuted,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          borderTopWidth: 1,
          borderTopColor: colors.outlineVariant,
          backgroundColor: colors.surface,
          paddingTop: spacing.xs,
          elevation: 0,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
          letterSpacing: 0.1,
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Home", tabBarIcon: tabIcon("home", "home-outline") }}
      />
      <Tabs.Screen
        name="bookings"
        options={{ title: "My Bookings", tabBarIcon: tabIcon("calendar", "calendar-outline") }}
      />
      <Tabs.Screen
        name="notifications"
        options={{
          title: "Notifications",
          tabBarIcon: tabIcon("notifications", "notifications-outline"),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: "Profile", tabBarIcon: tabIcon("person", "person-outline") }}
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
  indicator: { borderRadius: 14, backgroundColor: colors.surfaceContainer },
});
