import { useEffect, useRef, useState } from "react";
import { Animated, Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, radius, spacing, typography } from "../theme";
import type { IoniconName } from "./format";
import { usePressScale } from "./motion";

export type SelectOption = {
  value: string;
  label: string;
  description?: string;
};

/**
 * Controlled dropdown: a field that opens a bottom sheet of options. Used for
 * department, programme and admission year so the student can never type an
 * arbitrary value.
 */
export function SelectField({
  label,
  placeholder = "Select",
  value,
  options,
  onChange,
  icon,
  error,
  hint,
  disabled = false,
  title,
  searchable = false,
}: {
  label: string;
  placeholder?: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  icon?: IoniconName;
  error?: string;
  hint?: string;
  disabled?: boolean;
  title?: string;
  searchable?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { scale, onPressIn, onPressOut } = usePressScale(0.99);
  const selected = options.find((option) => option.value === value);

  return (
    <View style={{ gap: 6 }}>
      <Text style={[typography.labelMd, { color: error ? colors.primaryDeep : colors.onSurfaceVariant }]}>
        {label}
      </Text>
      <Animated.View style={{ transform: [{ scale }] }}>
        <Pressable
          onPress={() => setOpen(true)}
          onPressIn={onPressIn}
          onPressOut={onPressOut}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${selected?.label ?? placeholder}`}
          accessibilityHint="Opens a list of options"
          style={{
            minHeight: 54,
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.sm,
            paddingHorizontal: spacing.md,
            borderRadius: radius.lg,
            borderWidth: 1.5,
            borderColor: error ? colors.primaryDeep : selected ? colors.primary : colors.outlineVariant,
            backgroundColor: disabled ? colors.surfaceContainerHigh : colors.surfaceContainerLow,
            opacity: disabled ? 0.7 : 1,
          }}
        >
          {icon ? (
            <Ionicons name={icon} size={18} color={selected ? colors.primary : colors.onSurfaceMuted} />
          ) : null}
          <Text
            numberOfLines={1}
            style={[
              typography.bodyLg,
              { flex: 1, color: selected ? colors.onSurface : colors.onSurfaceDisabled },
            ]}
          >
            {selected?.label ?? placeholder}
          </Text>
          <Ionicons name="chevron-down" size={17} color={colors.onSurfaceMuted} />
        </Pressable>
      </Animated.View>
      {error ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Ionicons name="alert-circle" size={13} color={colors.primaryDeep} />
          <Text style={[typography.fine, { color: colors.primaryDeep, flex: 1 }]}>{error}</Text>
        </View>
      ) : hint ? (
        <Text style={[typography.fine, { color: colors.onSurfaceMuted }]}>{hint}</Text>
      ) : null}

      <OptionSheet
        visible={open}
        title={title ?? label}
        options={options}
        value={value}
        searchable={searchable}
        onSelect={(next) => {
          onChange(next);
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}

function OptionSheet({
  visible,
  title,
  options,
  value,
  searchable = false,
  onSelect,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: SelectOption[];
  value: string;
  searchable?: boolean;
  onSelect: (value: string) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const progress = useRef(new Animated.Value(0)).current;
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!visible) setQuery("");
  }, [visible]);

  const visibleOptions = query.trim()
    ? options.filter((option) =>
        `${option.label} ${option.description ?? ""}`.toLowerCase().includes(query.trim().toLowerCase())
      )
    : options;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
      onShow={() => {
        progress.setValue(0);
        Animated.timing(progress, {
          toValue: 1,
          duration: 220,
          useNativeDriver: true,
        }).start();
      }}
    >
      <View style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: "flex-end" }}>
        <Pressable
          style={{ flex: 1 }}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close options"
        />
        <Animated.View
          style={{
            backgroundColor: colors.surface,
            borderTopLeftRadius: 26,
            borderTopRightRadius: 26,
            paddingHorizontal: spacing.page,
            paddingTop: spacing.lg,
            paddingBottom: spacing.xl + insets.bottom,
            maxHeight: "80%",
            opacity: progress,
            transform: [
              { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [26, 0] }) },
            ],
          }}
          accessibilityViewIsModal
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
            <Text style={[typography.headlineMd, { color: colors.onSurface, flex: 1 }]}>{title}</Text>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close"
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: colors.surfaceTint,
              }}
            >
              <Ionicons name="close" size={18} color={colors.onSurface} />
            </Pressable>
          </View>
          {searchable ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.sm,
                marginTop: spacing.md,
                paddingHorizontal: spacing.md,
                height: 46,
                borderRadius: radius.md,
                borderWidth: 1.5,
                borderColor: colors.outlineVariant,
                backgroundColor: colors.surfaceContainerLow,
              }}
            >
              <Ionicons name="search" size={16} color={colors.onSurfaceMuted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search"
                placeholderTextColor={colors.onSurfaceDisabled}
                autoCorrect={false}
                accessibilityLabel={`Search ${title}`}
                style={[typography.bodyMd, { flex: 1, color: colors.onSurface, paddingVertical: 0 }]}
              />
              {query ? (
                <Pressable
                  onPress={() => setQuery("")}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                >
                  <Ionicons name="close-circle" size={16} color={colors.onSurfaceDisabled} />
                </Pressable>
              ) : null}
            </View>
          ) : null}

          <ScrollView
            style={{ marginTop: spacing.md }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: spacing.sm }}
          >
            {visibleOptions.length === 0 ? (
              <Text
                style={[
                  typography.bodyMd,
                  { color: colors.onSurfaceMuted, paddingVertical: spacing.lg, textAlign: "center" },
                ]}
              >
                No matches. Try another word.
              </Text>
            ) : null}
            {visibleOptions.map((option) => {
              const active = option.value === value;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => onSelect(option.value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={option.label}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: spacing.md,
                    paddingVertical: spacing.md,
                    paddingHorizontal: spacing.md,
                    marginBottom: 6,
                    borderRadius: radius.md,
                    borderWidth: 1,
                    borderColor: active ? colors.primary : colors.outlineVariant,
                    backgroundColor: active ? colors.surfaceContainer : colors.surface,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[typography.bodyMd, { color: colors.onSurface }]}>{option.label}</Text>
                    {option.description ? (
                      <Text style={[typography.fine, { color: colors.onSurfaceMuted, marginTop: 2 }]}>
                        {option.description}
                      </Text>
                    ) : null}
                  </View>
                  {active ? (
                    <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}
