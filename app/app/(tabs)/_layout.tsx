import type { ComponentProps, ReactElement } from "react";
import { useEffect, useRef } from "react";
import { Redirect, Tabs } from "expo-router";
import { Animated, ColorValue, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "@/src/theme";
import { useSession } from "@/src/auth/session";

type IconName = ComponentProps<typeof Ionicons>["name"];

/**
 * Bottom tab icon with an animated selected indicator: the green pill fades and
 * scales in behind the icon while the icon swaps from outline to filled.
 */
function TabBarIcon({
  active,
  inactive,
  color,
  focused,
}: {
  active: IconName;
  inactive: IconName;
  color: ColorValue;
  focused: boolean;
}) {
  const progress = useRef(new Animated.Value(focused ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(progress, {
      toValue: focused ? 1 : 0,
      useNativeDriver: true,
      speed: 18,
      bounciness: 6,
    }).start();
  }, [focused, progress]);

  return (
    <View style={{ width: 46, height: 28, alignItems: "center", justifyContent: "center" }}>
      <Animated.View
        style={{
          position: "absolute",
          width: 40,
          height: 26,
          borderRadius: 13,
          backgroundColor: colors.surfaceContainer,
          opacity: progress,
          transform: [
            { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) },
          ],
        }}
      />
      <Animated.View
        style={{
          transform: [
            { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) },
          ],
        }}
      >
        <Ionicons name={focused ? active : inactive} size={19} color={color as string} />
      </Animated.View>
    </View>
  );
}

function tabIcon(active: IconName, inactive: IconName) {
  return ({ color, focused }: { color: ColorValue; focused: boolean }): ReactElement => (
    <TabBarIcon active={active} inactive={inactive} color={color} focused={focused} />
  );
}

export default function TabsLayout() {
  const { state } = useSession();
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
      screenOptions={{
        headerShown: false,
        animation: "fade",
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.onSurfaceDisabled,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          borderTopWidth: 1,
          borderTopColor: colors.outlineVariant,
          backgroundColor: colors.surface,
          paddingTop: 6,
          elevation: 0,
          shadowColor: colors.primary,
          shadowOpacity: 0.05,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: -2 },
        },
        tabBarLabelStyle: {
          fontSize: 10.5,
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
