import { useEffect, useRef, type ComponentRef, type ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  Text,
  useWindowDimensions,
  View,
  type ImageSourcePropType,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { Easing, FadeInUp } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { colors, radius, shadows, spacing, typography } from "../../theme";
import { useReducedMotion } from "../motion";
import { AuthBackdrop } from "./AuthBackdrop";
import { AuthHeaderScene } from "./AuthHeaderScene";
import { KaheLoader } from "./KaheLoader";

/**
 * Shared shell for the pre-dashboard flow.
 *
 * layout:
 * - "sheet":   a deep green head with the brand and a soft light scene, then a
 *              white sheet that rises into place and carries the form. Used by
 *              Login. Flex ratios, so it holds from 640 dp to 900 dp.
 * - "bottom":  compact floating sheet above the safe area.
 * - "center":  compact floating sheet centred on screen.
 * - "full":    tall sheet with its own scroll + pinned footer (registration).
 */
export function AuthScreen({
  children,
  header,
  brand,
  footer,
  layout = "bottom",
  backdropImage,
  busy = false,
  busyLabel,
  scrollKey,
}: {
  children: ReactNode;
  header?: ReactNode;
  /** Content shown in the green head above a "sheet" layout. */
  brand?: ReactNode;
  footer?: ReactNode;
  layout?: "sheet" | "bottom" | "center" | "full";
  backdropImage?: ImageSourcePropType;
  busy?: boolean;
  busyLabel?: string;
  /** Changing this scrolls a "full" sheet back to the top (step changes). */
  scrollKey?: string | number;
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [scrollKey]);

  const sheet = (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.xxl,
        paddingHorizontal: layout === "full" ? 0 : spacing.xl,
        paddingTop: spacing.xl,
        paddingBottom: layout === "full" ? 0 : spacing.xl,
        overflow: "hidden",
        ...shadows.lg,
      }}
    >
      {children}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.primaryDeep }}>
      <StatusBar barStyle="light-content" />
      {/* The sheet layout has its own green head; the others keep the backdrop. */}
      <AuthBackdrop image={layout === "sheet" ? undefined : backdropImage} variant="atmosphere" />

      {layout === "sheet" ? (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          keyboardVerticalOffset={Platform.OS === "ios" ? insets.top : 0}
        >
          <View style={{ flex: 1 }}>
            {/* Green head: brand, back affordance, and one soft light scene. */}
            <View
              style={{
                flex: 0.37,
                paddingTop: insets.top + spacing.sm,
                paddingHorizontal: spacing.page,
                overflow: "hidden",
              }}
            >
              <AuthHeaderScene size={Math.round(Math.min(width * 1.1, height * 0.46, 440))} />
              {header}
              <View style={{ flex: 1, justifyContent: "center" }}>{brand}</View>
            </View>

            {/* White sheet, rising into place over the green with premium easing. */}
            <Animated.View
              entering={
                reduced
                  ? undefined
                  : FadeInUp.duration(620)
                      .easing(Easing.bezier(0.22, 1, 0.36, 1))
                      .withInitialValues({ opacity: 0, transform: [{ translateY: 24 }] })
              }
              style={{
                flex: 1,
                backgroundColor: colors.surface,
                borderTopLeftRadius: radius.xxl,
                borderTopRightRadius: radius.xxl,
                overflow: "hidden",
                ...shadows.lg,
              }}
            >
              {/* Light from the green head falling onto the sheet. */}
              <LinearGradient
                pointerEvents="none"
                colors={[colors.surfaceContainerLow, colors.surface]}
                style={{ position: "absolute", top: 0, left: 0, right: 0, height: 120 }}
              />

              <ScrollView
                ref={scrollRef}
                style={{ flex: 1 }}
                contentContainerStyle={{
                  paddingHorizontal: spacing.page,
                  paddingTop: spacing.xxl,
                  paddingBottom: insets.bottom + spacing.xxl,
                }}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                showsVerticalScrollIndicator={false}
              >
                {children}
              </ScrollView>
            </Animated.View>
          </View>
        </KeyboardAvoidingView>
      ) : (
        <View style={{ flex: 1, paddingTop: insets.top }}>
          {header ? <View style={{ paddingHorizontal: spacing.page }}>{header}</View> : null}

          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            keyboardVerticalOffset={Platform.OS === "ios" ? insets.top : 0}
          >
            {layout === "full" ? (
              <View style={{ flex: 1, marginTop: spacing.lg }}>
                <View
                  style={{
                    flex: 1,
                    backgroundColor: colors.surface,
                    borderTopLeftRadius: radius.xxl,
                    borderTopRightRadius: radius.xxl,
                    overflow: "hidden",
                  }}
                >
                  <ScrollView
                    ref={scrollRef}
                    style={{ flex: 1 }}
                    contentContainerStyle={{ paddingBottom: spacing.xxl }}
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="on-drag"
                    showsVerticalScrollIndicator={false}
                  >
                    {children}
                  </ScrollView>

                  {footer ? (
                    <View
                      style={{
                        paddingHorizontal: spacing.page,
                        paddingTop: spacing.md,
                        paddingBottom: insets.bottom + spacing.md,
                        borderTopWidth: 1,
                        borderTopColor: colors.outlineVariant,
                        backgroundColor: colors.surface,
                      }}
                    >
                      {footer}
                    </View>
                  ) : null}
                </View>
              </View>
            ) : (
              <ScrollView
                ref={scrollRef}
                style={{ flex: 1 }}
                contentContainerStyle={{
                  flexGrow: 1,
                  justifyContent: layout === "center" ? "center" : "flex-end",
                  paddingHorizontal: spacing.page,
                  paddingTop: spacing.lg,
                  paddingBottom: insets.bottom + spacing.xl,
                }}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                showsVerticalScrollIndicator={false}
              >
                {sheet}
              </ScrollView>
            )}
          </KeyboardAvoidingView>
        </View>
      )}

      {busy ? (
        <View
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 0,
            bottom: 0,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: colors.onPrimarySheet,
          }}
          accessibilityViewIsModal
        >
          <KaheLoader label={busyLabel ?? "One moment…"} />
        </View>
      ) : null}
    </View>
  );
}

/** Green header above the sheet: back affordance plus an optional label. */
export function AuthHeader({
  onBack,
  label,
  right,
}: {
  onBack?: () => void;
  label?: string;
  right?: ReactNode;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        minHeight: 44,
      }}
    >
      {onBack ? (
        <Pressable
          onPress={onBack}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={({ pressed }) => ({
            width: 44,
            height: 44,
            borderRadius: radius.full,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: colors.onPrimarySoft,
            borderWidth: 1,
            borderColor: colors.onPrimaryLine,
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Ionicons name="arrow-back" size={20} color={colors.onPrimary} />
        </Pressable>
      ) : null}

      <Text
        style={[typography.labelSm, { color: colors.onPrimaryMuted, letterSpacing: 1.4, flex: 1 }]}
        numberOfLines={1}
      >
        {label ?? ""}
      </Text>

      {right ?? null}
    </View>
  );
}
