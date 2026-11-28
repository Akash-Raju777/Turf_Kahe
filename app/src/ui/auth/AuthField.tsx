import { useEffect, useRef, useState } from "react";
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
import { colors, motion, spacing, typography } from "../../theme";
import type { IoniconName } from "../format";

/**
 * Auth input with a floating label.
 *
 * At rest the label sits inside the field; on focus or once a value exists it
 * lifts and shrinks. The border eases into the brand green and the icon brightens
 * at the same time — no shake, no flash.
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
  const float = useRef(new Animated.Value(value ? 1 : 0)).current;
  const glow = useRef(new Animated.Value(0)).current;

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
    ? colors.primaryDeep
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
          minHeight: 60,
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.sm,
          paddingHorizontal: spacing.md + 2,
          borderRadius: 16,
          borderWidth: 1.5,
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

        <View style={{ flex: 1, height: 58, justifyContent: "center" }}>
          <Animated.Text
            pointerEvents="none"
            style={[
              typography.bodyMd,
              {
                position: "absolute",
                left: 0,
                color: error
                  ? colors.primaryDeep
                  : glow.interpolate({
                      inputRange: [0, 1],
                      outputRange: [colors.onSurfaceMuted, colors.primary],
                    }),
                fontSize: float.interpolate({ inputRange: [0, 1], outputRange: [14.5, 11.5] }),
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
            placeholderTextColor={colors.onSurfaceDisabled}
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
              typography.bodyLg,
              {
                marginTop: 15,
                paddingVertical: 0,
                paddingHorizontal: 0,
                fontSize: 15.5,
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
          <Ionicons name="alert-circle" size={13} color={colors.primaryDeep} />
          <Text style={[typography.fine, { color: colors.primaryDeep, flex: 1 }]}>{error}</Text>
        </View>
      ) : hint ? (
        <Text style={[typography.fine, { color: colors.onSurfaceMuted, paddingHorizontal: 2 }]}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
