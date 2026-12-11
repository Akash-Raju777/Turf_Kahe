import { useState, type ComponentRef, type ReactNode, type RefObject } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import Animated, { FadeInDown, ReduceMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppButton } from "./Buttons";
import { colors, motion, radius, shadows, spacing, typography } from "../theme";

const infoSheetEntrance = FadeInDown.duration(motion.base).reduceMotion(ReduceMotion.System);

export type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  body?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  withReason?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  loading?: boolean;
  onConfirm: (reason: string) => void;
  onCancel: () => void;
};

/** Shared confirmation dialog with optional required reason field. */
export function ConfirmDialog({
  visible,
  title,
  body,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  withReason = false,
  reasonLabel = "Reason",
  reasonPlaceholder = "Add a short reason",
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const closeIfIdle = () => {
    if (!loading) onCancel();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={closeIfIdle}
    >
      <View style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: "center", padding: spacing.page }}>
        <Pressable
          style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}
          onPress={closeIfIdle}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel="Close dialog"
        />
        {visible ? (
          <ConfirmDialogBody
            title={title}
            body={body}
            confirmLabel={confirmLabel}
            cancelLabel={cancelLabel}
            destructive={destructive}
            withReason={withReason}
            reasonLabel={reasonLabel}
            reasonPlaceholder={reasonPlaceholder}
            loading={loading}
            onConfirm={onConfirm}
            onCancel={onCancel}
          />
        ) : null}
      </View>
    </Modal>
  );
}

type ConfirmDialogBodyProps = Omit<ConfirmDialogProps, "visible">;

/**
 * The dialog card, mounted only while the dialog is open. Because it remounts
 * on every open, the reason field always starts empty without an effect to
 * reset it.
 */
function ConfirmDialogBody({
  title,
  body,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  withReason = false,
  reasonLabel = "Reason",
  reasonPlaceholder = "Add a short reason",
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogBodyProps) {
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);

  const reasonMissing = withReason && reason.trim().length < 3;

  return (
    <View
      style={{
        width: "100%",
        maxWidth: 300,
        alignSelf: "center",
        backgroundColor: colors.surface,
        borderRadius: radius.xxl,
        padding: spacing.xxl,
        gap: spacing.sm,
        ...shadows.lg,
      }}
      accessibilityViewIsModal
    >
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: destructive ? colors.errorSoft : colors.surfaceContainer,
              marginBottom: spacing.xs,
            }}
          >
            <Ionicons
              name={destructive ? "alert-circle-outline" : "help-circle-outline"}
              size={22}
              color={destructive ? colors.error : colors.primary}
            />
          </View>
          <Text style={[typography.titleLg, { color: colors.onSurface }]}>{title}</Text>
          {body ? (
            <Text style={[typography.bodyMd, { color: colors.onSurfaceMuted }]}>{body}</Text>
          ) : null}

          {withReason ? (
            <View style={{ gap: 6, marginTop: spacing.sm }}>
              <Text style={[typography.labelMd, { color: colors.onSurfaceVariant }]}>{reasonLabel}</Text>
              <TextInput
                value={reason}
                onChangeText={setReason}
                onBlur={() => setTouched(true)}
                placeholder={reasonPlaceholder}
                placeholderTextColor={colors.onSurfaceMuted}
                multiline
                editable={!loading}
                accessibilityLabel={reasonLabel}
                style={[
                  typography.bodyMd,
                  {
                    minHeight: 64,
                    textAlignVertical: "top",
                    borderWidth: touched && reasonMissing ? 1.5 : 1,
                    borderColor: touched && reasonMissing ? colors.error : colors.outlineVariant,
                    borderRadius: radius.md,
                    padding: spacing.md,
                    color: colors.onSurface,
                    backgroundColor: colors.surfaceContainerLow,
                  },
                ]}
              />
              {touched && reasonMissing ? (
                <Text style={[typography.fine, { color: colors.error }]}>
                  Please add a reason (at least 3 characters).
                </Text>
              ) : null}
            </View>
          ) : null}

          <View style={{ flexDirection: "row", gap: spacing.sm, marginTop: spacing.md }}>
            <AppButton
              label={cancelLabel}
              onPress={onCancel}
              variant="outline"
              style={{ flex: 1 }}
              disabled={loading}
            />
            <AppButton
              label={confirmLabel}
              onPress={() => {
                if (reasonMissing) {
                  setTouched(true);
                  return;
                }
                onConfirm(reason.trim());
              }}
              variant={destructive ? "danger" : "primary"}
              loading={loading}
              style={{ flex: 1 }}
            />
          </View>
    </View>
  );
}

/** Bottom sheet for static information (rules, privacy, terms, about). */
export function InfoSheet({
  visible,
  title,
  subtitle,
  children,
  onClose,
  blurTarget,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  children: ReactNode;
  onClose: () => void;
  blurTarget?: RefObject<ComponentRef<typeof View> | null>;
}) {
  const insets = useSafeAreaInsets();

  const sheet = (
    <View style={{ flex: 1, backgroundColor: blurTarget ? "transparent" : colors.overlay, justifyContent: "flex-end" }}>
      {blurTarget ? (
        <BlurView
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
          blurTarget={blurTarget}
          blurMethod="dimezisBlurView"
          tint="light"
          intensity={65}
          blurReductionFactor={2}
        />
      ) : null}
      <Pressable
        style={{ flex: 1 }}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Dismiss information sheet"
      />
      <Animated.View
        entering={blurTarget ? infoSheetEntrance : undefined}
        style={{
          backgroundColor: blurTarget ? colors.veil : colors.surface,
          borderTopLeftRadius: radius.xxl,
          borderTopRightRadius: radius.xxl,
          paddingHorizontal: spacing.page,
          paddingTop: spacing.md,
          paddingBottom: spacing.xl + insets.bottom,
          maxHeight: "88%",
          ...shadows.raised,
        }}
        accessibilityViewIsModal
      >
        <View
          style={{
            alignSelf: "center",
            width: 36,
            height: 4,
            borderRadius: 2,
            backgroundColor: colors.disabled,
            marginTop: spacing.xs,
          }}
        />
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.md, marginTop: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <Text style={[typography.titleLg, { color: colors.onSurface }]}>{title}</Text>
            {subtitle ? (
              <Text style={[typography.bodySm, { color: colors.onSurfaceMuted, marginTop: 3 }]}>
                {subtitle}
              </Text>
            ) : null}
          </View>
          <Pressable
            onPress={onClose}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Close"
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: colors.surfaceContainerLow,
            }}
          >
            <Ionicons name="close" size={20} color={colors.onSurface} />
          </Pressable>
        </View>
        <ScrollView
          style={{ marginTop: spacing.md }}
          contentContainerStyle={{ paddingBottom: spacing.lg }}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      </Animated.View>
    </View>
  );

  if (blurTarget) {
    return visible ? <View style={StyleSheet.absoluteFill}>{sheet}</View> : null;
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      {sheet}
    </Modal>
  );
}

/** Lightweight full-screen busy overlay used while a destructive action runs. */
export function BusyOverlay({ visible, label = "Working…" }: { visible: boolean; label?: string }) {
  if (!visible) return null;
  return (
    <View
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: 0,
        bottom: 0,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: colors.overlaySoft,
      }}
    >
      <ActivityIndicator color={colors.primary} />
      <Text style={[typography.bodySm, { color: colors.onSurfaceMuted, marginTop: spacing.sm }]}>{label}</Text>
    </View>
  );
}
