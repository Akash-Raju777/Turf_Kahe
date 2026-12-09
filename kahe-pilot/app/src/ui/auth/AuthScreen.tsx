import { useEffect, useRef, type ComponentRef, type ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  Text,
  View,
  type ImageSourcePropType,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, shadows, spacing, typography } from "../../theme";
import { AuthBackdrop } from "./AuthBackdrop";
import { KaheLoader } from "./KaheLoader";
import { AmbientBackground } from "../BackgroundMotion";

/**
 * Shared shell for the pre-dashboard flow.
 *
 * layout:
 * - "sheet":   photograph above, white form sheet filling the rest of the screen.
 *              The form owns the visible area, so there is no empty green void.
 *              Used by Login. (Flex ratios, so it scales with any screen height.)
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
  /** Content shown in the photographed area above a "sheet" layout. */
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
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [scrollKey]);

  const sheet = (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: layout === "full" ? 26 : 28,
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
      <AuthBackdrop
        image={backdropImage}
        variant={layout === "sheet" ? "photo" : "atmosphere"}
      />
      {/* Ambient decoration is a flat-screen effect: the pitch outline and
          football outlines read as ghost tiles when drawn over a photograph,
          so they stay off the photo-backed login layout. */}
      {layout !== "sheet" ? <AmbientBackground tone="green" /> : null}

      {layout === "sheet" ? (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          keyboardVerticalOffset={Platform.OS === "ios" ? insets.top : 0}
        >
          <View style={{ flex: 1 }}>
            {/* Photograph area: header + brand. ~30% of the screen, flex-based. */}
            <View
              style={{
                flex: 0.42,
                paddingTop: insets.top + spacing.sm,
                paddingHorizontal: spacing.page,
              }}
            >
              {header}
              <View style={{ flex: 1, justifyContent: "center" }}>{brand}</View>
            </View>

            {/* White form sheet: takes every remaining pixel. */}
            <View
              style={{
                flex: 1,
                backgroundColor: colors.surface,
                borderTopLeftRadius: 30,
                borderTopRightRadius: 30,
                overflow: "hidden",
                borderTopWidth: 1,
                borderTopColor: colors.outlineVariant,
                ...shadows.md,
              }}
            >
              <ScrollView
                ref={scrollRef}
                style={{ flex: 1 }}
                contentContainerStyle={{
                  paddingHorizontal: spacing.page,
                  paddingTop: spacing.xl,
                  paddingBottom: insets.bottom + spacing.xl,
                }}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                showsVerticalScrollIndicator={false}
              >
                {children}
              </ScrollView>
            </View>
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
                    borderTopLeftRadius: 26,
                    borderTopRightRadius: 26,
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
            backgroundColor: "rgba(255,255,255,0.94)",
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
            width: 36,
            height: 36,
            borderRadius: 12,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "rgba(255,255,255,0.14)",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.18)",
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Ionicons name="arrow-back" size={18} color={colors.onPrimary} />
        </Pressable>
      ) : null}

      <Text
        style={[
          typography.labelSm,
          { color: "rgba(255,255,255,0.82)", letterSpacing: 1.4, flex: 1 },
        ]}
        numberOfLines={1}
      >
        {label ?? ""}
      </Text>

      {right ?? null}
    </View>
  );
}
