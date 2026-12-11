# Admin Bookings Screen Redesign

**Date:** December 11, 2026  
**File Modified:** `app/app/(admin)/bookings.tsx`

## Summary

Redesigned the admin bookings screen with two major improvements:

1. **Consolidated Filter Button** - All filters (date, status, turf, sport, department) moved into a single filter button with a bottom sheet modal
2. **Today's Schedule** - Moved from dashboard to bookings screen with department visibility (ready for Phase 2)

---

## Changes

### 1. Filter Button (Replaces Inline Filter Chips)

**Old Design:**
- Search bar at top
- 4 inline filter rows below search:
  - Date (7-day chips)
  - Status (all/upcoming/completed/cancelled)
  - Turf (all turfs)
  - Sport (all sports)
- Took up significant vertical space
- Filters always visible

**New Design:**
- Search bar + Filter button in one row
- Filter button shows active filter count badge
- Tapping opens bottom sheet modal with all filters
- Filters organized in scrollable sections:
  - Date (7 days)
  - Status (4 options)
  - Turf (all turfs)
  - Sport (all sports)
  - Department (8 departments) ⭐ NEW
- "Clear All" and "Apply Filters" buttons at bottom
- Much cleaner, more scannable main screen

**Filter Button States:**
- No filters: Gray background, funnel icon only
- Filters active: Deep green background, white funnel icon + count badge
- Badge shows number of active filters (1-5)

---

### 2. Today's Schedule (Moved from Dashboard)

**Location:** Top of bookings screen, above search/filter

**Features:**
- Shows up to 8 active bookings for today
- Sorted by slot start time (earliest first)
- Each row shows:
  - Green vertical accent bar (4px)
  - Student name (bold)
  - Turf · Sport · Time slot (e.g., "3:00 PM – 4:00 PM")
  - Department pill (placeholder ready for Phase 2)
- Tapping row opens booking detail
- Shows count: "X active bookings · [date]"
- "+ N more bookings today" footer if >8

**Department Integration (Phase 2 Ready):**
- Department filter in filter sheet
- Department pill on each schedule row (currently hidden, TODO comments in place)
- Requires `studentDepartmentId` field added to `Booking` type

**When Hidden:**
- Today's Schedule only appears if there are active bookings today
- Empty days show bookings list directly

---

## Technical Implementation

### New State
```typescript
const [departmentId, setDepartmentId] = useState("all");
const [filterOpen, setFilterOpen] = useState(false);
const [now] = useState(() => Date.now()); // Lint-safe
```

### Filter Count Badge
```typescript
const activeFilterCount = [
  date !== "all",
  status !== "all",
  turfId !== "all",
  sport !== "all",
  departmentId !== "all",
].filter(Boolean).length;
```

### Today's Schedule Logic
```typescript
const today = getTodayKolkata();
const todaysBookings = items.filter(
  (booking) => booking.date === today && ACTIVE_STATUSES.includes(booking.status)
);
const schedule = [...todaysBookings]
  .sort((a, b) => a.slotStart.localeCompare(b.slotStart))
  .slice(0, 8);
```

### Department Filter (Phase 2)
```typescript
// Currently no-op until Booking type extended
if (departmentId !== "all") {
  // TODO: Add studentDepartmentId to Booking type in Phase 2
}
```

---

## UI Components Used

- **Modal** - Bottom sheet for filter panel
- **Pressable** - Filter button, schedule rows
- **ScrollView** - Scrollable filter content
- **Ionicons** - Funnel icon, close icon
- **Card** - Today's Schedule container
- **SectionHeader** - "Today's Schedule" title
- **Chip** - All filter options
- **Divider** - Between filter sections
- **AppButton** - Clear All / Apply Filters
- **IconButton** - Close filter sheet
- **SearchField** - Existing search bar

---

## Design Tokens

### Colors
- Filter button active: `colors.primaryDeep` (#033A21)
- Filter button inactive: `colors.surfaceContainerLow`
- Badge background: `colors.onPrimary` (white)
- Badge text: `colors.primaryDeep`
- Schedule accent bar: `colors.primaryAccent` (#0E7A47)
- Modal overlay: `colors.overlay`
- Modal background: `colors.background`

### Typography
- Schedule student name: `typography.titleMd` (16px, 600 weight)
- Schedule details: `typography.fine` (12px, 400 weight)
- Filter section labels: `typography.labelMd` (14px, 500 weight)
- Badge count: `typography.labelSm` (12px, 500 weight, 11px override)

### Spacing
- Filter button padding: `spacing.md` (12px)
- Schedule card gap: `spacing.md` (12px)
- Schedule row padding: `spacing.md` (12px)
- Filter sheet padding: `spacing.lg` (16px)
- Section gaps: `spacing.lg` (16px)

### Border Radius
- Filter button: `radius.md` (12px)
- Schedule rows: `radius.md` (12px)
- Filter sheet top corners: `radius.xxl` (24px)
- Badge: 10px (half height)

---

## Departments Available

From `src/academic/catalogue.ts`:

1. Artificial Intelligence and Data Science (`ai-ds`)
2. Computer Science and Engineering (`cse`)
3. Electronics and Communication Engineering (`ece`)
4. Electrical and Electronics Engineering (`eee`)
5. Mechanical Engineering (`mech`)
6. Civil Engineering (`civil`)
7. Computer Applications (`computer-applications`)
8. Science and Humanities (`science-humanities`)

---

## Phase 2 TODO

To enable department filtering and pills:

1. **Extend Booking Type** (`src/types/index.ts`):
   ```typescript
   export type Booking = {
     // ... existing fields
     studentDepartmentId?: string; // NEW
   };
   ```

2. **Update MockApi** (`src/services/mockApi.ts`):
   - Include `studentDepartmentId` when creating bookings
   - Populate from student's `departmentId`

3. **Enable Filter Logic** (bookings.tsx line 90):
   ```typescript
   if (departmentId !== "all" && booking.studentDepartmentId !== departmentId) return false;
   ```

4. **Show Department Pills** (bookings.tsx line 192):
   ```typescript
   const dept = DEPARTMENTS.find((d) => d.id === booking.studentDepartmentId);
   {dept ? (
     <Pill label={dept.name} tone="neutral" icon="business-outline" />
   ) : null}
   ```

---

## User Flow

### Viewing Today's Schedule
1. Admin opens Bookings tab
2. Sees "Today's Schedule" card at top (if bookings exist)
3. Views up to 8 upcoming slots with student names, turfs, sports, times
4. Taps any row → opens booking detail
5. Sees "+ N more bookings today" if >8

### Using Filters
1. Admin taps filter button (funnel icon)
2. Bottom sheet slides up
3. Scrolls through 5 filter sections
4. Taps chips to select filters
5. Sees active filter count update in real-time
6. Taps "Apply Filters" → sheet closes, list updates
7. Filter button shows count badge
8. Taps "Clear All" → resets all filters

### Search + Filter Combined
1. Admin types in search bar → filters by text
2. Taps filter button → adds structured filters
3. Both filters apply simultaneously
4. Empty state shows "No matching bookings" with "Clear filters" button

---

## Accessibility

- Filter button: `accessibilityRole="button"`, label includes count
- Modal overlay: Pressable to close, `accessibilityLabel="Close filters"`
- Filter sheet: `accessibilityViewIsModal`
- Schedule rows: `accessibilityRole="button"`, descriptive labels
- All chips: Pressable with accessible labels
- Close button: `accessibilityLabel="Close filters"`

---

## Performance Notes

- Filter sheet renders only when open (Modal `visible` prop)
- Schedule limited to 8 rows (slice prevents over-rendering)
- Today's bookings filtered once, sorted once
- Filter count computed from boolean array (O(5))
- Department pills commented out (zero render cost until Phase 2)

---

## Testing Checklist

- [ ] Filter button opens bottom sheet
- [ ] Filter button shows correct count badge
- [ ] Filter button changes color when filters active
- [ ] All 5 filter sections work (date/status/turf/sport/department)
- [ ] "Clear All" resets all filters
- [ ] "Apply Filters" closes sheet and updates list
- [ ] Tapping overlay closes filter sheet
- [ ] Close button (X) closes filter sheet
- [ ] Today's Schedule appears when bookings exist
- [ ] Today's Schedule hidden when no bookings today
- [ ] Schedule rows sorted by time (earliest first)
- [ ] Schedule limited to 8 rows
- [ ] "+ N more" footer shows when >8 bookings
- [ ] Tapping schedule row opens booking detail
- [ ] Search + filters work together
- [ ] Empty state shows when no matches
- [ ] Department filter chips render (8 departments)
- [ ] Department filter currently no-ops (Phase 2 not ready)
- [ ] Refresh button reloads data

---

## Validation

✅ `npx tsc --noEmit` passes  
✅ `npx eslint` passes  
✅ No unused imports  
✅ No unused variables  
✅ Lint-safe date handling (`useState(() => Date.now())`)  
✅ All theme tokens from `src/theme.ts`  
✅ All department data from `src/academic/catalogue.ts`  
✅ FadeSlideIn stagger animations  
✅ AdminNavBar active="bookings"  

---

## Migration Notes

**Breaking Changes:** None - this is a UI-only redesign

**Backwards Compatible:** Yes - all existing API methods unchanged

**Data Required:** None - works with current Booking type

**Phase 2 Ready:** Department filter and pills commented with TODO markers

---

**Implementation complete.** The admin bookings screen now has a cleaner layout with a consolidated filter button and Today's Schedule moved from the dashboard, ready for department filtering in Phase 2.
