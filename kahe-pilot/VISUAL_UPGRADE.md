# Gallery-Minimal Visual Upgrade

## Design Language

**Sophistication through restraint**: every element earns its place.

### Spatial System
- Page margin: **28px** (up from 20) — room to breathe
- Card elevation: **soft lift** via 24px blur + subtle shadow
- Section spacing: **48px** vertical rhythm (xxl × 2)
- Hero heights: **280px** minimum for impact
- Corner radii: **24px** cards (statement), **16px** rows (quiet)

### Typography Scale (revised)
- **Display**: 36/42 (hero moments only)
- **Headline Lg**: 28/34 (screen titles)
- **Headline Md**: 22/28 (section heads)
- **Title Lg**: 19/25 (card titles) — NEW
- **Body**: 15/22 (comfortable reading)
- **Label**: 13/18 (metadata, not shouting)
- **Fine**: 12/16 (captions only)

### Card Architecture
1. **Hero Card** — full-bleed photo, 280px tall, deep scrim, white type, one CTA
2. **Elevated Card** — white surface, 24px radius, blur+shadow, generous padding (24px)
3. **Info Row** — no container, just label + value + hairline, 56px min-height
4. **Stat Tile** — number-first, label underneath, no box

### Motion Signature (upgraded)
- **Parallax hero** — 1.00 → 1.08 scale on scroll (0–200px)
- **Blur header** — fade in background blur as hero exits
- **Staggered cards** — 60ms per card (up from 40), easeOutQuint
- **Shared element** — turf card → detail hero morphs position+scale
- **Spring press** — damping 15, stiffness 300 (bouncy but controlled)

---

## Screen-by-Screen Redesign

### 1. Home (Priority 1)

**Current problems:**
- Hero is static and boxed
- Turf rail feels like a list
- Quick Info is redundant filler
- Too many micro-sections

**New layout:**
```
┌─────────────────────────────────────────┐
│  [AppBar: avatar right, no title]      │ ← transparent, fades to blur on scroll
├─────────────────────────────────────────┤
│                                         │
│  [HERO: 320px, parallax photo]         │ ← full-width, deep scrim
│   "Book Your Turf"                     │   white display type
│   [CTA: ghost button on photo]         │   minimal affordance
│                                         │
├─────────────────────────────────────────┤
│                                         │
│  Campus Turfs          [3 arenas]      │ ← title + count, no "Our"
│                                         │
│  [Card 1: elevated]  [Card 2]  [Card3] │ ← horizontal scroll
│   280×200, photo top, name+status      │   no decorative icons
│                                         │
├─────────────────────────────────────────┤
│                                         │
│  Next Booking                           │ ← if exists
│  [Elevated card: photo left, details]  │   or empty state (clean)
│   56px avatar + 3 lines                │
│                                         │
├─────────────────────────────────────────┤
│                                         │
│  [KAHE Sports · v1.0]                  │ ← footer, fine grey
│                                         │
└─────────────────────────────────────────┘
```

**Removed:**
- Quick Info section (redundant)
- Decorative icons in empty states
- "Our Turfs" wording → "Campus Turfs"
- Pulsing dot on hero (too busy)

**Added:**
- Parallax on hero photo
- Blur header transition
- Elevated card shadow system
- Generous 48px section gaps

---

### 2. Turf Details (Priority 1)

**Current problems:**
- Gallery dots feel childish
- Sports pills are small and cramped
- Amenities list is visually heavy
- Two CTAs compete for attention

**New layout:**
```
┌─────────────────────────────────────────┐
│  [← Back]                    [Share]    │ ← transparent over photo
├─────────────────────────────────────────┤
│                                         │
│  [GALLERY: 360px, full-bleed]          │ ← paging, NO dots
│   swipe or auto-scroll                 │   page indicator: 1/3 pill
│                                         │   bottom-right, subtle
│                                         │
├─────────────────────────────────────────┤
│                                         │
│  Central Turf              [Open]      │ ← headline + status pill
│  Floodlit football pitch with...       │   body grey, 2 lines max
│                                         │
│  Free for KAHE students                │ ← one line, green label
│                                         │
├─────────────────────────────────────────┤
│                                         │
│  Choose Sport                           │ ← title only
│  [Football] [Cricket] [Volleyball]     │   large pills, 48px tall
│   one selected, rest outlined          │   full-width on mobile
│                                         │
├─────────────────────────────────────────┤
│                                         │
│  Facilities                             │
│  Floodlights · Changing rooms ·        │ ← inline text, bullets
│  Drinking water · First aid            │   no grid, no icons
│                                         │
├─────────────────────────────────────────┤
│                                         │
│  Schedule                               │
│  Fixed hourly slots · 1 hour each      │ ← text summary
│  Open Mon–Sat · Closed Sunday          │   no "6 slots" count
│                                         │
├─────────────────────────────────────────┤
│                                         │
│  [Book this turf →]                    │ ← ONE CTA, elevated
│                                         │   56px tall, shadow
└─────────────────────────────────────────┘
```

**Removed:**
- Gallery dots (use 1/3 count pill instead)
- Amenity grid with icons (inline text with bullets)
- "Show all" toggle (just show them)
- Decorative facility icons

**Added:**
- Full-bleed 360px gallery
- Large 48px sport pills
- Inline facility list (sophisticated)
- One prominent CTA

---

### 3. Slot Picker (Priority 2)

**Current problems:**
- Date cells feel cramped
- Slot rows are dense and hard to scan
- Taken/past states not visually clear
- Selected state could be bolder

**New layout:**
```
┌─────────────────────────────────────────┐
│  [← Back]  Choose Date & Time           │
├─────────────────────────────────────────┤
│                                         │
│  [Date strip: 7 days, horizontal]      │ ← 64px cells, rounded
│   Thu 12  Fri 13  Sat 14  Sun 15       │   selected: green fill
│    Dec     Dec     Dec     Dec          │   disabled: 40% opacity
│                                         │
├─────────────────────────────────────────┤
│                                         │
│  Available Slots (6)                    │ ← section title + count
│                                         │
│  [3:30 PM – 4:30 PM]                   │ ← 72px rows, clean
│   1 hour · Football                    │   time is headline
│                                         │   meta is caption
│  [4:30 PM – 5:30 PM]                   │
│   1 hour · Football                    │
│                                         │
│  [5:30 PM – 6:30 PM]  TAKEN            │ ← muted, no interaction
│   1 hour · Football                    │
│                                         │
│  [Selected: 3:30 PM]                   │ ← elevated, check icon
│   Central Turf · 1 hour                │   green border
│                                         │
├─────────────────────────────────────────┤
│                                         │
│  [Continue to summary →]               │ ← sticky bottom
│                                         │
└─────────────────────────────────────────┘
```

**Removed:**
- Busy time labels (just show range)
- Decorative sport icons in rows
- Border around every slot

**Added:**
- 72px slot rows (up from 64)
- Elevated selected card
- Clear taken/past muting
- Sticky CTA at bottom

---

### 4. Booking Confirmed (Priority 2)

**Current problems:**
- Success animation is small
- Too many info rows feel like a receipt
- Two CTAs are redundant

**New layout:**
```
┌─────────────────────────────────────────┐
│                                         │
│         [Success: 120px]               │ ← BIG animated check
│                                         │   center screen
│      Booking Confirmed                  │   display type
│                                         │
│      Your turf is reserved             │ ← body, grey
│      See you on the pitch!             │
│                                         │
├─────────────────────────────────────────┤
│                                         │
│  [Card: turf photo + details]          │ ← ONE elevated card
│   Central Turf                         │   photo 120×120 left
│   Friday, Dec 13 · 3:30 PM             │   3 lines of info
│   1 hour · Football                    │   booking ID small
│                                         │
├─────────────────────────────────────────┤
│                                         │
│  Free for KAHE students                │ ← reminder, centered
│  No payment is taken in this app       │   fine print
│                                         │
├─────────────────────────────────────────┤
│                                         │
│  [View booking details →]              │ ← ONE CTA
│                                         │
│  Done                                   │ ← text link, subtle
│                                         │
└─────────────────────────────────────────┘
```

**Removed:**
- InfoRow list (too receipt-like)
- Two competing CTAs
- Booking ID prominence

**Added:**
- Larger 120px success mark
- Single elevated summary card
- Photo in confirmation
- One clear next step

---

### 5. Login (Priority 3)

**Current problems:**
- Already clean, but could be more spacious

**Refinements:**
- Increase top padding (hero → form gap)
- 32px between fields (up from 16)
- Larger headline: display scale
- Guest section gets a hairline top only (no card)

---

### 6. Admin Dashboard (Priority 3)

**Current problems:**
- Stat tiles are small and boxy
- Schedule list feels cramped
- Quick actions are redundant

**New layout:**
```
┌─────────────────────────────────────────┐
│  KAHE TURF ADMIN                        │
│  Good morning, Admin         [Refresh]  │
│  Friday, Dec 13 · 4 active bookings     │
├─────────────────────────────────────────┤
│                                         │
│  Today's Activity                       │
│                                         │
│  [32  Booked]  [3  Open]  [1  Closed]  │ ← BIG numbers
│   confirmed     turfs      for maint    │   tiny labels
│                                         │   no boxes
├─────────────────────────────────────────┤
│                                         │
│  Upcoming (5)              View all →   │
│                                         │
│  3:30 PM  Central Turf  Amit Kumar      │ ← clean rows
│  4:30 PM  East Field    Sarah Lee       │   time + turf + name
│  5:30 PM  West Ground   Rahul Shah      │   no icons
│                                         │
├─────────────────────────────────────────┤
│                                         │
│  [Bookings] [Turfs] [Availability]     │ ← bottom nav, labeled
│                                         │
└─────────────────────────────────────────┘
```

**Removed:**
- Quick actions cards (redundant with nav)
- Decorative icons in stats
- Boxes around stat tiles

**Added:**
- Number-first stats (48px numbers)
- Clean upcoming list
- More breathing room

---

## Implementation Order

1. **Update theme tokens** (spacing, typography, shadows)
2. **Home** (biggest impact)
3. **Turf details** (second-most used)
4. **Slot picker** (core UX)
5. **Booking confirmed** (delight moment)
6. **Login + auth** (refinement)
7. **Admin dashboard** (staff experience)
8. **Remaining screens** (apply patterns)

---

## Acceptance Criteria

- **No decorative icons** unless they carry meaning
- **No redundant labels** ("Our Turfs" → "Campus Turfs")
- **No boxes inside boxes**
- **Minimum 48px between sections**
- **One focal element per screen**
- **Every card is elevated** (shadow + subtle blur)
- **Type does the hierarchy work**, not borders
- **Motion is subtle and sophisticated**, not bouncy

Ready to start implementation with theme updates, then screen-by-screen.
