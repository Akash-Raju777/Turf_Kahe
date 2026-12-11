import { useEffect, useState } from "react";
import {
  Animated,
  Easing,
  Pressable,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, motion, radius, spacing, typography } from "../../theme";
import type { IoniconName } from "../format";

/**
 * Auth input with a floating label.
 *
 * At rest the label sits inside the field; on focus or once a value exists it
 * lifts and shrinks. The border eases into the brand green and the icon brightens
 * at the same time — no shake, no flash.
 *
 * Box geometry follows DESIGN_SPEC.md §3.2 (52 px control, `radius.md`, 1 px
 * hairline at rest, 1.5 px `primary` when focused, 1.5 px `error` when invalid,
 * `bodyMd` text, `onSurfaceMuted` placeholder). The label floats inside rather
 * than sitting above, because moving it would re-flow every auth screen — that
 * is a screen change, not a component change, and screens are out of scope here.
 */
export function AuthField({
  label,
  value,
  onChangeText,
  icon,
  secure = false,
  error,
  hint,
  placeholder,
  keyboardType,
  autoCapitalize = "none",
  autoComplete,
  textContentType,
  returnKeyType,
  onSubmitEditing,
  editable = true,
  maxLength,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  icon?: IoniconName;
  secure?: boolean;
  error?: string;
  hint?: string;
  placeholder?: string;
  keyboardType?: TextInputProps["keyboardType"];
  autoCapitalize?: TextInputProps["autoCapitalize"];
  autoComplete?: TextInputProps["autoComplete"];
  textContentType?: TextInputProps["textContentType"];
  returnKeyType?: TextInputProps["returnKeyType"];
  onSubmitEditing?: TextInputProps["onSubmitEditing"];
  editable?: boolean;
  maxLength?: number;
}) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(secure);
  // Held in state (not a ref) so the Animated values are stable across renders
  // without reading a ref during render.
  const [float] = useState(() => new Animated.Value(value ? 1 : 0));
  const [glow] = useState(() => new Animated.Value(0));

  const lifted = focused || value.length > 0;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(float, {
        toValue: lifted ? 1 : 0,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.timing(glow, {
        toValue: focused ? 1 : 0,
        duration: motion.fast,
        easing: Easing.out(Easing.quad),
        useNativeDriver: false,
      }),
    ]).start();
  }, [float, focused, lifted, glow]);

  const borderColor = error
    ? colors.error
    : glow.interpolate({
        inputRange: [0, 1],
        outputRange: [colors.outlineVariant, colors.primary],
      });

  const background = glow.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.surfaceContainerLow, colors.surface],
  });

  return (
    <View style={{ gap: 6 }}>
      <Animated.View
        style={{
          minHeight: 56,
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.sm,
          paddingHorizontal: spacing.lg,
          borderRadius: radius.md,
          borderWidth: error ? 1.5 : glow.interpolate({ inputRange: [0, 1], outputRange: [1, 1.5] }),
          borderColor,
          backgroundColor: background,
          opacity: editable ? 1 : 0.7,
        }}
      >
        {icon ? (
          <Animated.View
            style={{
              opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }),
              transform: [
                { scale: glow.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) },
              ],
            }}
          >
            <Ionicons name={icon} size={18} color={focused ? colors.primary : colors.onSurfaceMuted} />
          </Animated.View>
        ) : null}

        <View style={{ flex: 1, height: 52, justifyContent: "center" }}>
          <Animated.Text
            pointerEvents="none"
            style={[
              typography.bodyMd,
              {
                position: "absolute",
                left: 0,
                color: error
                  ? colors.error
                  : glow.interpolate({
                      inputRange: [0, 1],
                      outputRange: [colors.onSurfaceMuted, colors.primary],
                    }),
                fontSize: float.interpolate({ inputRange: [0, 1], outputRange: [15, 12] }),
                transform: [
                  { translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, -11] }) },
                ],
              },
            ]}
          >
            {label}
          </Animated.Text>

          <TextInput
            value={value}
            onChangeText={onChangeText}
            placeholder={lifted ? placeholder : undefined}
            placeholderTextColor={colors.onSurfaceMuted}
            secureTextEntry={hidden}
            editable={editable}
            autoCapitalize={autoCapitalize}
            autoCorrect={false}
            keyboardType={keyboardType}
            autoComplete={autoComplete}
            textContentType={textContentType}
            returnKeyType={returnKeyType}
            onSubmitEditing={onSubmitEditing}
            maxLength={maxLength}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            accessibilityLabel={label}
            style={[
              typography.bodyMd,
              {
                marginTop: 14,
                paddingVertical: 0,
                paddingHorizontal: 0,
                color: colors.onSurface,
              },
            ]}
          />
        </View>

        {secure ? (
          <Pressable
            onPress={() => setHidden((current) => !current)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={hidden ? "Show password" : "Hide password"}
          >
            <Ionicons
              name={hidden ? "eye-outline" : "eye-off-outline"}
              size={19}
              color={focused ? colors.primary : colors.onSurfaceMuted}
            />
          </Pressable>
        ) : null}
      </Animated.View>

      {error ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 2 }}>
          <Ionicons name="alert-circle" size={14} color={colors.error} />
          <Text style={[typography.fine, { color: colors.error, flex: 1 }]}>{error}</Text>
        </View>
      ) : hint ? (
        <Text style={[typography.fine, { color: colors.onSurfaceMuted, paddingHorizontal: 2 }]}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
