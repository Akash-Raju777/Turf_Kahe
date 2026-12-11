import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, Text, TextInput, TextInputProps, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, layout, motion, radius, spacing, typography } from "../theme";
import type { IoniconName } from "./format";

export type TextFieldProps = {
  label?: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  icon?: IoniconName;
  error?: string;
  hint?: string;
  secure?: boolean;
  editable?: boolean;
  autoCapitalize?: TextInputProps["autoCapitalize"];
  keyboardType?: TextInputProps["keyboardType"];
  returnKeyType?: TextInputProps["returnKeyType"];
  onSubmitEditing?: TextInputProps["onSubmitEditing"];
  onBlur?: TextInputProps["onBlur"];
  onFocus?: TextInputProps["onFocus"];
  accessibilityLabel?: string;
  autoComplete?: TextInputProps["autoComplete"];
  textContentType?: TextInputProps["textContentType"];
  multiline?: boolean;
  /** Uses the admin edit accent for labels, focus borders and icons. */
  editableAccent?: boolean;
};

/**
 * Labeled input with default, focused, filled, invalid and disabled states.
 * Focus is animated: the border and surface ease into the active state instead
 * of snapping.
 */
export function TextField({
  label,
  value,
  onChangeText,
  placeholder,
  icon,
  error,
  hint,
  secure = false,
  editable = true,
  autoCapitalize = "none",
  keyboardType,
  returnKeyType,
  onSubmitEditing,
  onBlur,
  onFocus,
  accessibilityLabel,
  autoComplete,
  textContentType,
  multiline = false,
  editableAccent = false,
}: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(secure);
  const focus = useRef(new Animated.Value(0)).current;
  const labelLift = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(focus, {
      toValue: focused ? 1 : 0,
      duration: motion.fast,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false,
    }).start();
    Animated.timing(labelLift, {
      toValue: focused ? 1 : 0,
      duration: motion.fast,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [focused, focus, labelLift]);

  const accentColor = editableAccent ? colors.editable : colors.primary;
  const borderColor = error
    ? colors.error
    : focus.interpolate({ inputRange: [0, 1], outputRange: [colors.outlineVariant, accentColor] });

  const background = !editable
    ? colors.surfaceContainer
    : focus.interpolate({
        inputRange: [0, 1],
        outputRange: [colors.surfaceContainerLow, colors.surface],
      });

  return (
    <View style={{ gap: 6 }}>
      {label ? (
        <Animated.Text
          style={[
            typography.labelMd,
            {
              color: error ? colors.error : editableAccent ? colors.editable : colors.onSurfaceVariant,
              transform: [
                { translateX: labelLift.interpolate({ inputRange: [0, 1], outputRange: [0, 2] }) },
              ],
            },
          ]}
        >
          {label}
        </Animated.Text>
      ) : null}
      <Animated.View
        style={{
          minHeight: layout.inputHeight,
          flexDirection: "row",
          alignItems: multiline ? "flex-start" : "center",
          gap: spacing.sm,
          paddingHorizontal: spacing.lg,
          paddingVertical: multiline ? spacing.md : 0,
          borderRadius: radius.md,
          // 1 px at rest, 1.5 px when focused or invalid (§3.2).
          borderWidth: focused || error ? 1.5 : 1,
          borderColor,
          backgroundColor: background,
        }}
      >
        {icon ? (
          <Animated.View
            style={{
              opacity: focus.interpolate({ inputRange: [0, 1], outputRange: [0.65, 1] }),
              transform: [
                { scale: focus.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) },
              ],
            }}
          >
            <Ionicons
              name={icon}
              size={18}
              color={focused ? accentColor : colors.onSurfaceMuted}
            />
          </Animated.View>
        ) : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.onSurfaceMuted}
          secureTextEntry={hidden}
          editable={editable}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          keyboardType={keyboardType}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          accessibilityLabel={accessibilityLabel ?? label ?? placeholder}
          autoComplete={autoComplete}
          textContentType={textContentType}
          multiline={multiline}
          style={[
            typography.bodyMd,
            {
              flex: 1,
              color: colors.onSurface,
              paddingVertical: 0,
              minHeight: multiline ? 80 : undefined,
              textAlignVertical: multiline ? "top" : "center",
            },
          ]}
        />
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
              color={colors.onSurfaceMuted}
            />
          </Pressable>
        ) : null}
      </Animated.View>
      {error ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Ionicons name="alert-circle" size={14} color={colors.error} />
          <Text style={[typography.fine, { color: colors.error, flex: 1 }]}>{error}</Text>
        </View>
      ) : hint ? (
        <Text style={[typography.fine, { color: colors.onSurfaceMuted }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function SearchField({
  value,
  onChangeText,
  placeholder = "Search",
  accessibilityLabel,
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  accessibilityLabel?: string;
}) {
  const [focused, setFocused] = useState(false);

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
        minHeight: 48,
        paddingHorizontal: spacing.md,
        borderRadius: radius.md,
        backgroundColor: focused ? colors.surface : colors.surfaceContainerLow,
        borderWidth: focused ? 1.5 : 1,
        borderColor: focused ? colors.primary : colors.outlineVariant,
      }}
    >
      <Ionicons name="search" size={18} color={focused ? colors.primary : colors.onSurfaceMuted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.onSurfaceMuted}
        accessibilityLabel={accessibilityLabel ?? placeholder}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[typography.bodyMd, { flex: 1, color: colors.onSurface, paddingVertical: 0 }]}
      />
      {value.length > 0 ? (
        <Pressable
          onPress={() => onChangeText("")}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
        >
          <Ionicons name="close-circle" size={18} color={colors.onSurfaceDisabled} />
        </Pressable>
      ) : null}
    </View>
  );
}
