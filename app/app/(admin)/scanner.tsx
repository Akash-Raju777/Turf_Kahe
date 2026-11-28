import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { CameraView, BarcodeScanningResult, useCameraPermissions } from "expo-camera";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { getApi } from "@/src/services/api";
import { Booking } from "@/src/types";
import { colors, radius, spacing, typography } from "@/src/theme";
import {
  AdminHeader,
  AdminNavBar,
  AppButton,
  Card,
  FadeSlideIn,
  IconButton,
  InfoRow,
  Screen,
  StatusBadge,
  formatDateLong,
  formatDateTime,
  slotRange,
} from "@/src/ui";

type ScanResult =
  | { status: "success"; booking: Booking; checkedInAt: string }
  | { status: "error"; message: string };

export default function AdminScanner() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [focused, setFocused] = useState(false);
  const [torch, setTorch] = useState(false);
  const [working, setWorking] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [permissionRequested, setPermissionRequested] = useState(false);
  const lock = useRef(false);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, [])
  );

  const onBarcodeScanned = async ({ data }: BarcodeScanningResult) => {
    if (lock.current) return;
    lock.current = true;
    setWorking(true);
    setResult(null);
    try {
      const scanned = await getApi().scanQr(data);
      setResult({ status: "success", booking: scanned.booking, checkedInAt: scanned.checkedInAt });
    } catch (e) {
      setResult({
        status: "error",
        message: e instanceof Error ? e.message : "This QR could not be checked in.",
      });
    } finally {
      setWorking(false);
    }
  };

  const scanAgain = () => {
    lock.current = false;
    setResult(null);
    setWorking(false);
  };

  const cameraReady = permission?.granted && focused;

  return (
    <View style={{ flex: 1, backgroundColor: colors.surfaceTint }}>
      <Screen
        header={
          <AdminHeader
            title="QR Check-In"
            eyebrow="TURF GATE"
            subtitle="Scan a student's confirmed booking pass"
            onBack={() => router.back()}
            right={
              permission?.granted ? (
                <IconButton
                  name={torch ? "flashlight" : "flashlight-outline"}
                  tone="dark"
                  accessibilityLabel={torch ? "Turn torch off" : "Turn torch on"}
                  onPress={() => setTorch((current) => !current)}
                />
              ) : undefined
            }
          />
        }
        padded
      >
        <View style={{ paddingTop: spacing.lg, gap: spacing.lg }}>
          <View
            style={{
              height: 336,
              borderRadius: radius.xxl,
              overflow: "hidden",
              backgroundColor: "#07170D",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {!permission ? (
              <ActivityIndicator color={colors.primaryBright} />
            ) : !permission.granted ? (
              <View style={{ alignItems: "center", padding: spacing.xl, gap: spacing.sm }}>
                <View
                  style={{
                    width: 54,
                    height: 54,
                    borderRadius: 27,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: "rgba(255,255,255,0.1)",
                  }}
                >
                  <Ionicons name="camera-outline" size={25} color={colors.onPrimary} />
                </View>
                <Text style={[typography.titleMd, { color: colors.onPrimary, textAlign: "center" }]}>
                  Camera access needed
                </Text>
                <Text
                  style={[
                    typography.bodySm,
                    { color: "rgba(255,255,255,0.72)", textAlign: "center", maxWidth: 260 },
                  ]}
                >
                  Allow camera access to scan booking QR passes at the turf gate.
                </Text>
                <AppButton
                  label="Allow Camera"
                  size="sm"
                  icon="camera-outline"
                  loading={permissionRequested && !permission.granted}
                  onPress={async () => {
                    setPermissionRequested(true);
                    await requestPermission();
                  }}
                  style={{ marginTop: spacing.sm, paddingHorizontal: spacing.xxl }}
                  fullWidth={false}
                />
              </View>
            ) : (
              <>
                {cameraReady ? (
                  <CameraView
                    style={{ flex: 1, width: "100%" }}
                    facing="back"
                    enableTorch={torch}
                    barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                    onBarcodeScanned={working || result ? undefined : onBarcodeScanned}
                  />
                ) : null}
                <View
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    width: 218,
                    height: 218,
                    borderRadius: 24,
                    borderWidth: 2,
                    borderColor: "rgba(255,255,255,0.55)",
                  }}
                >
                  {[
                    { top: -2, left: -2, borderTopWidth: 4, borderLeftWidth: 4 },
                    { top: -2, right: -2, borderTopWidth: 4, borderRightWidth: 4 },
                    { bottom: -2, left: -2, borderBottomWidth: 4, borderLeftWidth: 4 },
                    { bottom: -2, right: -2, borderBottomWidth: 4, borderRightWidth: 4 },
                  ].map((corner, index) => (
                    <View
                      key={index}
                      style={{
                        position: "absolute",
                        width: 26,
                        height: 26,
                        borderColor: colors.primaryBright,
                        ...corner,
                      }}
                    />
                  ))}
                </View>
                <View
                  style={{
                    position: "absolute",
                    bottom: spacing.md,
                    backgroundColor: "rgba(0,0,0,0.45)",
                    borderRadius: radius.full,
                    paddingHorizontal: spacing.md,
                    paddingVertical: 5,
                  }}
                >
                  <Text style={[typography.fine, { color: colors.onPrimary }]}>
                    {working ? "Checking booking…" : "Align the QR inside the frame"}
                  </Text>
                </View>
              </>
            )}
          </View>

          {working ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, justifyContent: "center" }}>
              <ActivityIndicator color={colors.primary} />
              <Text style={[typography.bodySm, { color: colors.onSurfaceMuted }]}>Validating booking…</Text>
            </View>
          ) : null}

          {result?.status === "success" ? (
            <FadeSlideIn scaleFrom={0.96} offset={16}>
            <Card style={{ borderColor: colors.successSoft }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                <View
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 19,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: colors.successSoft,
                  }}
                >
                  <Ionicons name="checkmark-circle" size={22} color={colors.success} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[typography.titleMd, { color: colors.onSurface }]}>Check-in confirmed</Text>
                  <Text style={[typography.fine, { color: colors.onSurfaceMuted }]}>
                    {formatDateTime(result.checkedInAt)}
                  </Text>
                </View>
                <StatusBadge status={result.booking.status} />
              </View>
              <View style={{ marginTop: spacing.sm }}>
                <InfoRow label="Student" value={result.booking.studentName} emphasis />
                <InfoRow label="Booking ID" value={result.booking.id} />
                <InfoRow label="Turf" value={result.booking.turfName ?? "Campus Turf"} />
                <InfoRow label="Sport" value={result.booking.sport} />
                <InfoRow label="Date" value={formatDateLong(result.booking.date)} />
                <InfoRow
                  label="Time"
                  value={slotRange(result.booking.slotStart, result.booking.slotEnd)}
                />
              </View>
              <AppButton
                label="Scan Next Booking"
                icon="qr-code-outline"
                onPress={scanAgain}
                style={{ marginTop: spacing.md }}
              />
            </Card>
            </FadeSlideIn>
          ) : null}

          {result?.status === "error" ? (
            <FadeSlideIn scaleFrom={0.96} offset={16}>
            <Card style={{ borderColor: colors.errorSoft }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                <View
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 19,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: colors.errorSoft,
                  }}
                >
                  <Ionicons name="alert-circle" size={22} color={colors.error} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[typography.titleMd, { color: colors.onSurface }]}>Check-in not completed</Text>
                  <Text style={[typography.bodySm, { color: colors.onSurfaceMuted, marginTop: 2 }]}>
                    {result.message}
                  </Text>
                </View>
              </View>
              <AppButton
                label="Scan Again"
                variant="outline"
                icon="refresh"
                onPress={scanAgain}
                style={{ marginTop: spacing.md }}
              />
            </Card>
            </FadeSlideIn>
          ) : null}

          {!result ? (
            <FadeSlideIn delay={80} offset={12}>
            <Card flat>
              <Text style={[typography.titleMd, { color: colors.onSurface, marginBottom: spacing.xs }]}>
                Before you scan
              </Text>
              <Text style={[typography.bodySm, { color: colors.onSurfaceMuted, lineHeight: 19 }]}>
                Check-in is only valid from 15 minutes before the slot until 15 minutes after it starts. The scanner
                rejects cancelled, already checked-in, wrong-date and unrecognised passes.
              </Text>
            </Card>
            </FadeSlideIn>
          ) : null}
        </View>
      </Screen>

      <AdminNavBar active="scan" />
    </View>
  );
}
