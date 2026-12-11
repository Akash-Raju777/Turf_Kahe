import { useEffect, useRef, useState, type ComponentProps, type ReactElement, type ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleProp,
  View,
  ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, motion, shadows, spacing } from "../theme";
import { createRefreshGuard } from "../utils/refresh";
import { FadeSlideIn } from "./motion";

type RefreshControlElement = ReactElement<ComponentProps<typeof RefreshControl>>;

/**
 * Pull-to-refresh wired to a screen's existing loader.
 *
 * The spinner state is deliberately separate from a screen's first-load
 * `loading` state: a pull only ever shows the small spinner and keeps the
 * current content on screen. Overlapping pulls are ignored, and a refresh
 * that settles after the screen unmounts never touches state.
 */
export function usePullToRefresh(load: () => Promise<void>) {
  const [refreshing, setRefreshing] = useState(false);
  // Created once via the state initializer: stable across renders and never
  // read from a ref during render.
  const [guard] = useState(createRefreshGuard);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      guard.dispose();
    };
  }, [guard]);

  const refresh = () =>
    guard.run(async () => {
      if (mounted.current) setRefreshing(true);
      try {
        await load();
      } finally {
        if (mounted.current) setRefreshing(false);
      }
    });

  return {
    refresh,
    refreshControl: (
      <RefreshControl
        refreshing={refreshing}
        onRefresh={() => void refresh()}
        colors={[colors.primary]}
        tintColor={colors.primary}
        progressBackgroundColor={colors.surface}
      />
    ),
  };
}

export type ScreenProps = {
  children: ReactNode;
  /** Render children inside a vertical ScrollView (default true). */
  scroll?: boolean;
  /** Apply the standard 20pt horizontal page padding. */
  padded?: boolean;
  /**
   * Header rendered at the top of the page. On a scrolling screen it sits
   * inside the ScrollView, so it scrolls away with the content; on a
   * non-scrolling screen it stays fixed above the body.
   */
  header?: ReactNode;
  /** Sticky bottom action area rendered above the device safe area. */
  footer?: ReactNode;
  bg?: string;
  contentStyle?: StyleProp<ViewStyle>;
  statusBar?: "dark-content" | "light-content";
  /** Add the device bottom inset to the footer (use outside a tab navigator). */
  bottomInset?: boolean;
  keyboard?: boolean;
  refreshControl?: RefreshControlElement;
  /** Animate the screen body on mount. AnimatedScreen disables this to avoid nesting. */
  animate?: boolean;
};

/**
 * Every screen shares this container so backgrounds, page padding, scroll
 * behaviour and sticky footers stay consistent across the app.
 */
export function Screen({
  children,
  scroll = true,
  padded = true,
  header,
  footer,
  bg = colors.background,
  contentStyle,
  statusBar = "dark-content",
  bottomInset = false,
  keyboard = false,
  refreshControl,
  animate = true,
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  const pagePad = padded ? spacing.page : 0;

  const body = scroll ? (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={[
        {
          paddingHorizontal: pagePad,
          paddingBottom: footer ? spacing.xxl : spacing.xxxl,
          flexGrow: 1,
        },
        contentStyle,
      ]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
      refreshControl={refreshControl}
    >
      {header ? <View style={{ marginHorizontal: -pagePad }}>{header}</View> : null}
      {children}
    </ScrollView>
  ) : (
    <View style={[{ flex: 1, paddingHorizontal: padded ? spacing.page : 0 }, contentStyle]}>{children}</View>
  );

  const animatedBody = animate ? (
    <FadeSlideIn offset={6} duration={motion.base} style={{ flex: 1 }}>
      {body}
    </FadeSlideIn>
  ) : body;

  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <StatusBar barStyle={statusBar} />
      {scroll ? null : header}
      {keyboard ? (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          {animatedBody}
        </KeyboardAvoidingView>
      ) : (
        animatedBody
      )}
      {footer ? (
        <View
          style={{
            backgroundColor: colors.surface,
            borderTopWidth: 1,
            borderTopColor: colors.outlineVariant,
            paddingHorizontal: spacing.page,
            paddingTop: spacing.md,
            paddingBottom: spacing.md + (bottomInset ? insets.bottom : 0),
            ...shadows.raised,
          }}
        >
          {footer}
        </View>
      ) : null}
    </View>
  );
}

/**
 * A screen whose whole body fades and lifts in on mount. Used by the student
 * flow so a navigation never cuts abruptly from one screen to the next.
 */
export function AnimatedScreen({ children, ...props }: ScreenProps) {
  return (
    <View style={{ flex: 1, backgroundColor: props.bg ?? colors.background }}>
      <FadeSlideIn offset={8} duration={300} style={{ flex: 1 }}>
        <Screen {...props} animate={false}>
          {children}
        </Screen>
      </FadeSlideIn>
    </View>
  );
}
