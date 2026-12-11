import { useCallback, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { getApi } from "@/src/services/api";
import { getTodayKolkata } from "@/src/rules";
import { addDaysKolkata, kolkataWeekday } from "@/src/utils/date";
import { BlockedSlot, SlotTemplate, Turf } from "@/src/types";
import { colors, radius, spacing, typography } from "@/src/theme";
import {
  AdminHeader,
  AdminNavBar,
  AppButton,
  Banner,
  Card,
  Chip,
  ConfirmDialog,
  EmptyState,
  FadeSlideIn,
  IconButton,
  InfoSheet,
  Pill,
  Screen,
  SectionHeader,
  Skeleton,
  TextField,
  formatDateLong,
  formatDayNumber,
  formatTime,
  formatWeekday,
  slotRange,
} from "@/src/ui";

type SlotStatus = "available" | "booked" | "blocked" | "closed";

const STATUS_TONE: Record<SlotStatus, "success" | "info" | "danger" | "neutral"> = {
  available: "success",
  booked: "info",
  blocked: "danger",
  closed: "neutral",
};

export default function AdminAvailability() {
  const router = useRouter();
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(admin)");
  };
  const params = useLocalSearchParams<{ turfId?: string }>();
  const [turfs, setTurfs] = useState<Turf[]>([]);
  const [turfId, setTurfId] = useState(typeof params.turfId === "string" ? params.turfId : "");
  const [date, setDate] = useState(getTodayKolkata());
  const [slots, setSlots] = useState<SlotTemplate[]>([]);
  const [blocks, setBlocks] = useState<BlockedSlot[]>([]);
  const [booked, setBooked] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [working, setWorking] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const [blockTarget, setBlockTarget] = useState<SlotTemplate | null>(null);
  const [reopenTarget, setReopenTarget] = useState<BlockedSlot | null>(null);
  const [weeklyTarget, setWeeklyTarget] = useState<SlotTemplate | null>(null);
  const [slotEditorOpen, setSlotEditorOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState<SlotTemplate | null>(null);
  const [slotStart, setSlotStart] = useState("");
  const [slotEnd, setSlotEnd] = useState("");
  const [slotError, setSlotError] = useState("");
  const [slotSaving, setSlotSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SlotTemplate | null>(null);

  const weekday = kolkataWeekday(date);
  const dates = Array.from({ length: 7 }, (_, index) => addDaysKolkata(getTodayKolkata(), index));
  const selectedTurf = turfs.find((turf) => turf.id === turfId) ?? null;

  const load = useCallback(async (isCurrent: () => boolean) => {
    try {
      setLoading(true);
      setError("");
      const turfList = await getApi().getTurfs();
      if (!isCurrent()) return;
      setTurfs(turfList);
      const selected = turfList.find((turf) => turf.id === turfId)?.id ?? turfList[0]?.id;
      if (!selected) {
        setSlots([]);
        setBlocks([]);
        setBooked([]);
        return;
      }
      if (turfId !== selected) {
        setTurfId(selected);
        return;
      }
      const [allSlots, allBlocks, taken] = await Promise.all([
        getApi().getSlotsForTurf(selected),
        getApi().getBlockedSlots(),
        getApi().getBookedSlotIds(selected, date),
      ]);
      if (!isCurrent()) return;
      setSlots(
        allSlots
          .filter((slot) => slot.weekday === weekday)
          .sort((a, b) => a.order - b.order)
      );
      setBlocks(allBlocks.filter((block) => block.turfId === selected));
      setBooked(taken);
    } catch (e) {
      if (!isCurrent()) return;
      setSlots([]);
      setBlocks([]);
      setBooked([]);
      setError(e instanceof Error ? e.message : "Could not load availability.");
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [turfId, date, weekday]);

  useFocusEffect(
    useCallback(() => {
      let current = true;
      void load(() => current);
      return () => { current = false; };
      // reloadKey is a deliberate trigger: mutations bump it to re-run load
      // through this effect even though `load` itself never reads it.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [load, reloadKey])
  );

  const wholeDayBlock = blocks.find((block) => block.date === date && !block.slotId);

  const blockFor = (slot: SlotTemplate) =>
    blocks.find((block) => block.date === date && block.slotId === slot.id) ?? wholeDayBlock;

  const statusFor = (slot: SlotTemplate): SlotStatus => {
    if (blockFor(slot)) return "blocked";
    if (booked.includes(slot.id)) return "booked";
    if (!slot.enabled) return "closed";
    return "available";
  };

  const blockSlot = async (reason: string) => {
    if (!blockTarget || !turfId) return;
    setWorking(true);
    try {
      await getApi().createBlockedSlot({ turfId, date, slotId: blockTarget.id, reason });
      setBlockTarget(null);
      setNotice("Slot blocked. Any affected student was notified.");
      setReloadKey((key) => key + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not block the slot.");
      setBlockTarget(null);
    } finally {
      setWorking(false);
    }
  };

  const reopenSlot = async () => {
    if (!reopenTarget) return;
    setWorking(true);
    try {
      await getApi().deleteBlockedSlot(reopenTarget.id);
      setReopenTarget(null);
      setNotice("Slot reopened for student bookings.");
      setReloadKey((key) => key + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not reopen the slot.");
      setReopenTarget(null);
    } finally {
      setWorking(false);
    }
  };

  const toggleWeekly = async () => {
    if (!weeklyTarget) return;
    setWorking(true);
    try {
      await getApi().updateSlot(weeklyTarget.id, { enabled: !weeklyTarget.enabled });
      setNotice(weeklyTarget.enabled ? "Weekly slot closed." : "Weekly slot reopened.");
      setWeeklyTarget(null);
      setReloadKey((key) => key + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update the slot.");
      setWeeklyTarget(null);
    } finally {
      setWorking(false);
    }
  };

  const openSlotEditor = (slot?: SlotTemplate) => {
    setEditingSlot(slot ?? null);
    setSlotStart(slot?.startTime ?? "18:00");
    setSlotEnd(slot?.endTime ?? "19:00");
    setSlotError("");
    setSlotEditorOpen(true);
  };

  const saveSlot = async () => {
    if (!turfId) return;
    const start = slotStart.trim();
    const end = slotEnd.trim();
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(start) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(end)) {
      setSlotError("Use 24-hour HH:mm values, for example 18:00 and 19:00.");
      return;
    }
    if (start >= end) {
      setSlotError("End time must be after start time.");
      return;
    }
    setSlotSaving(true);
    setSlotError("");
    try {
      if (editingSlot) {
        await getApi().updateSlot(editingSlot.id, { startTime: start, endTime: end });
      } else {
        const order = slots.reduce((highest, slot) => Math.max(highest, slot.order), -1) + 1;
        await getApi().createSlot({ turfId, weekday, startTime: start, endTime: end, order, enabled: true });
      }
      setSlotEditorOpen(false);
      setNotice(editingSlot ? "Slot timing updated." : "Slot added to this weekday.");
      setReloadKey((key) => key + 1);
    } catch (e) {
      setSlotError(e instanceof Error ? e.message : "Could not save the slot.");
    } finally {
      setSlotSaving(false);
    }
  };

  const deleteSlot = async () => {
    if (!deleteTarget) return;
    setWorking(true);
    try {
      await getApi().deleteSlot(deleteTarget.id);
      setDeleteTarget(null);
      setNotice("Recurring slot deleted. Existing bookings keep their saved times.");
      setReloadKey((key) => key + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete the slot.");
      setDeleteTarget(null);
    } finally {
      setWorking(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Screen
        header={
          <AdminHeader
            title="Availability & Slots"
            eyebrow="SCHEDULE CONTROL"
            subtitle={`${selectedTurf?.name ?? "Select a turf"} · ${formatDateLong(date)}`}
            onBack={goBack}
            right={
              <IconButton
                name="refresh"
                tone="dark"
                accessibilityLabel="Refresh availability"
                onPress={() => {
                  setLoading(true);
                  setReloadKey((key) => key + 1);
                }}
              />
            }
          />
        }
        padded
      >
        <View style={{ paddingTop: spacing.lg, gap: spacing.lg }}>
          {notice ? <Banner tone="success" message={notice} /> : null}
          {error ? <Banner tone="error" message={error} /> : null}

          <FadeSlideIn offset={10}>
          <View style={{ gap: 6 }}>
            <Text style={[typography.labelSm, { color: colors.onSurfaceMuted, textTransform: "uppercase" }]}>
              Turf
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {turfs.map((turf) => (
                <Chip
                  key={turf.id}
                  label={turf.name}
                  selected={turfId === turf.id}
                  onPress={() => {
                    if (turf.id === turfId) return;
                    setTurfId(turf.id);
                    setLoading(true);
                    setNotice("");
                  }}
                />
              ))}
            </ScrollView>
          </View>
          </FadeSlideIn>

          <FadeSlideIn delay={60} offset={10}>
          <View style={{ gap: 6 }}>
            <Text style={[typography.labelSm, { color: colors.onSurfaceMuted, textTransform: "uppercase" }]}>
              Date · Asia/Kolkata
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {dates.map((value) => (
                <Pressable
                  key={value}
                  onPress={() => {
                    if (value === date) return;
                    setDate(value);
                    setLoading(true);
                    setNotice("");
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: value === date }}
                  style={({ pressed }) => ({
                    minWidth: 58,
                    alignItems: "center",
                    paddingVertical: 7,
                    paddingHorizontal: spacing.sm,
                    borderRadius: radius.md,
                    borderWidth: 1,
                    borderColor: value === date ? colors.primary : colors.outlineVariant,
                    backgroundColor: value === date ? colors.primary : colors.surface,
                    opacity: pressed ? 0.85 : 1,
                  })}
                >
                  <Text
                    style={[
                      typography.fine,
                      {
                        fontSize: 9.5,
                        color: value === date ? colors.onPrimaryMuted : colors.onSurfaceMuted,
                      },
                    ]}
                  >
                    {formatWeekday(value).toUpperCase()}
                  </Text>
                  <Text
                    style={[
                      typography.titleMd,
                      { color: value === date ? colors.onPrimary : colors.onSurface, marginTop: 1 },
                    ]}
                  >
                    {formatDayNumber(value)}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
          </FadeSlideIn>

          {!loading && wholeDayBlock ? (
            <Card tone="muted" flat style={{ borderColor: colors.errorSoft }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                <Ionicons name="lock-closed-outline" size={17} color={colors.error} />
                <View style={{ flex: 1 }}>
                  <Text style={[typography.titleMd, { color: colors.onSurface }]}>Turf closed this date</Text>
                  <Text style={[typography.bodySm, { color: colors.onSurfaceMuted, marginTop: 2 }]}>
                    {wholeDayBlock.reason}
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={() => setReopenTarget(wholeDayBlock)}
                accessibilityRole="button"
                style={{ marginTop: spacing.sm, alignSelf: "flex-start" }}
              >
                <Text style={[typography.labelMd, { color: colors.editable }]}>Reopen this date</Text>
              </Pressable>
            </Card>
          ) : null}

          <View>
            <SectionHeader
              title={`Time Slots · ${formatDateLong(date)}`}
              caption="Blocked slots are hidden from students immediately"
              actionLabel={selectedTurf && !loading ? "Add slot" : undefined}
              actionTone="editable"
              onAction={() => openSlotEditor()}
            />
            {loading ? (
              <View style={{ gap: spacing.sm }}>
                {[0, 1, 2, 3].map((key) => (
                  <Skeleton key={key} height={86} style={{ borderRadius: radius.lg }} />
                ))}
              </View>
            ) : slots.length === 0 ? (
              <EmptyState
                icon="time-outline"
                title="No slots for this day"
                body="This turf has no weekly slots configured for this weekday."
              />
            ) : (
              <View style={{ gap: spacing.sm }}>
                {slots.map((slot, index) => {
                  const status = statusFor(slot);
                  const block = blockFor(slot);
                  return (
                    <FadeSlideIn key={slot.id} delay={Math.min(index, 6) * 55} offset={12}>
                    <Card flat style={{ padding: spacing.md, gap: spacing.sm }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                        <View
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: 11,
                            alignItems: "center",
                            justifyContent: "center",
                            backgroundColor: colors.background,
                          }}
                        >
                          <Ionicons name="time-outline" size={16} color={colors.primary} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text
                            style={[
                              typography.labelLg,
                              { color: colors.onSurface, fontVariant: ["tabular-nums"], fontSize: 14 },
                            ]}
                          >
                            {slotRange(slot.startTime, slot.endTime)}
                          </Text>
                          <Text style={[typography.fine, { color: colors.onSurfaceMuted, marginTop: 1 }]} numberOfLines={1}>
                            {status === "blocked"
                              ? block?.reason || "Blocked"
                              : status === "booked"
                                ? "Student slot booked"
                                : status === "closed"
                                  ? "Closed every week"
                                  : "Open for booking"}
                          </Text>
                        </View>
                        <Pill label={status.charAt(0).toUpperCase() + status.slice(1)} tone={STATUS_TONE[status]} />
                      </View>

                      {!wholeDayBlock ? (
                        <View
                          style={{
                            flexDirection: "row",
                            justifyContent: "flex-end",
                            gap: spacing.md,
                            flexWrap: "wrap",
                            borderTopWidth: 1,
                            borderTopColor: colors.outlineVariant,
                            paddingTop: spacing.sm,
                          }}
                        >
                          <Pressable
                            onPress={() => (block ? setReopenTarget(block) : setBlockTarget(slot))}
                            accessibilityRole="button"
                            accessibilityLabel={block ? "Reopen slot" : "Block slot"}
                            hitSlop={6}
                          >
                            <Text style={[typography.labelSm, { color: colors.editable, letterSpacing: 0 }]}>
                              {block ? "Reopen slot" : "Block slot"}
                            </Text>
                          </Pressable>
                          <Pressable
                            onPress={() => setWeeklyTarget(slot)}
                            accessibilityRole="button"
                            accessibilityLabel={slot.enabled ? "Close weekly slot" : "Open weekly slot"}
                            hitSlop={6}
                          >
                            <Text style={[typography.labelSm, { color: colors.editable, letterSpacing: 0 }]}>
                              {slot.enabled ? "Close weekly" : "Open weekly"}
                            </Text>
                          </Pressable>
                          <Pressable
                            onPress={() => openSlotEditor(slot)}
                            accessibilityRole="button"
                            accessibilityLabel="Edit slot timing"
                            hitSlop={6}
                          >
                            <Text style={[typography.labelSm, { color: colors.editable, letterSpacing: 0 }]}>Edit timing</Text>
                          </Pressable>
                          <Pressable
                            onPress={() => setDeleteTarget(slot)}
                            accessibilityRole="button"
                            accessibilityLabel="Delete recurring slot"
                            hitSlop={6}
                          >
                            <Text style={[typography.labelSm, { color: colors.editable, letterSpacing: 0 }]}>Delete</Text>
                          </Pressable>
                        </View>
                      ) : null}
                    </Card>
                    </FadeSlideIn>
                  );
                })}
              </View>
            )}
          </View>

          <Text style={[typography.fine, { color: colors.onSurfaceMuted, lineHeight: 16 }]}>
            Slot times are managed by the sports office. Changes to weekly slots apply to future bookings only; existing bookings keep their saved times.
          </Text>
        </View>
      </Screen>

      <AdminNavBar active="turfs" />

      <ConfirmDialog
        visible={!!blockTarget}
        title="Block this slot?"
        body={
          blockTarget
            ? `${slotRange(blockTarget.startTime, blockTarget.endTime)} on ${formatDateLong(date)}. Any active booking in this slot is cancelled and the student is notified.`
            : undefined
        }
        confirmLabel="Block Slot"
        destructive
        withReason
        reasonLabel="Reason"
        reasonPlaceholder="e.g. Maintenance, campus event, rain"
        loading={working}
        onCancel={() => setBlockTarget(null)}
        onConfirm={(reason) => void blockSlot(reason)}
      />

      <ConfirmDialog
        visible={!!reopenTarget}
        title="Reopen this slot?"
        body="The slot will be available to students again."
        confirmLabel="Reopen"
        loading={working}
        onCancel={() => setReopenTarget(null)}
        onConfirm={() => void reopenSlot()}
      />

      <ConfirmDialog
        visible={!!weeklyTarget}
        title={weeklyTarget?.enabled ? "Close this weekly slot?" : "Open this weekly slot?"}
        body={
          weeklyTarget
            ? `${formatTime(weeklyTarget.startTime)} – ${formatTime(weeklyTarget.endTime)} every ${formatWeekday(date)}. This changes the recurring template, not existing bookings.`
            : undefined
        }
        confirmLabel={weeklyTarget?.enabled ? "Close Weekly" : "Open Weekly"}
        destructive={!!weeklyTarget?.enabled}
        loading={working}
        onCancel={() => setWeeklyTarget(null)}
        onConfirm={() => void toggleWeekly()}
      />

      <ConfirmDialog
        visible={!!deleteTarget}
        title="Delete this recurring slot?"
        body={
          deleteTarget
            ? `${formatTime(deleteTarget.startTime)} - ${formatTime(deleteTarget.endTime)} every ${formatWeekday(date)}. Existing bookings are kept unchanged.`
            : undefined
        }
        confirmLabel="Delete Slot"
        destructive
        loading={working}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void deleteSlot()}
      />

      <InfoSheet
        visible={slotEditorOpen}
        title={editingSlot ? "Edit slot timing" : "Add slot timing"}
        subtitle={`Recurring every ${formatWeekday(date)} on ${selectedTurf?.name ?? "this turf"}`}
        onClose={() => setSlotEditorOpen(false)}
      >
        <View style={{ gap: spacing.md }}>
          <TextField
            label="Start time"
            value={slotStart}
            onChangeText={setSlotStart}
            placeholder="18:00"
            keyboardType="numbers-and-punctuation"
            editable={!slotSaving}
            editableAccent
          />
          <TextField
            label="End time"
            value={slotEnd}
            onChangeText={setSlotEnd}
            placeholder="19:00"
            keyboardType="numbers-and-punctuation"
            editable={!slotSaving}
            editableAccent
          />
          {slotError ? <Banner tone="error" message={slotError} /> : null}
          <AppButton
            label={editingSlot ? "Save Timing" : "Add Slot"}
            icon="checkmark"
            loading={slotSaving}
            onPress={() => void saveSlot()}
            editable
          />
          <Text style={[typography.fine, { color: colors.onSurfaceMuted, lineHeight: 17 }]}>
            Times use Asia/Kolkata 24-hour time. Existing booking snapshots do not change.
          </Text>
        </View>
      </InfoSheet>
    </View>
  );
}
