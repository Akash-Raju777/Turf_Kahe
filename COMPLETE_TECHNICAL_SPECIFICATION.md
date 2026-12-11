# Karpagam Campus Turf Booking System
## Complete Technical Specification Document

**Project Name:** Karpagam Campus Turf Booking Application  
**Version:** 1.0  
**Last Updated:** December 11, 2026  
**Document Type:** Complete Technical Specification & Implementation Guide  
**Target Platforms:** Android (Primary), iOS (Secondary), Web (Future)

---

## TABLE OF CONTENTS

1. [Executive Summary](#1-executive-summary)
2. [Project Overview](#2-project-overview)
3. [Business Requirements](#3-business-requirements)
4. [System Architecture](#4-system-architecture)
5. [Technology Stack](#5-technology-stack)
6. [Application Structure](#6-application-structure)
7. [User Roles & Permissions](#7-user-roles--permissions)
8. [Feature Specifications](#8-feature-specifications)
9. [Business Rules Engine](#9-business-rules-engine)
10. [Database Design](#10-database-design)
11. [API Specifications](#11-api-specifications)
12. [Authentication & Authorization](#12-authentication--authorization)
13. [UI/UX Design Guidelines](#13-uiux-design-guidelines)
14. [Mobile Application Details](#14-mobile-application-details)
15. [Backend Server Specifications](#15-backend-server-specifications)
16. [Security Requirements](#16-security-requirements)
17. [Testing & Quality Assurance](#17-testing--quality-assurance)
18. [Deployment & Infrastructure](#18-deployment--infrastructure)
19. [Configuration Management](#19-configuration-management)
20. [Implementation Roadmap](#20-implementation-roadmap)

---

## 1. EXECUTIVE SUMMARY

The Karpagam Campus Turf Booking System is a **FREE** mobile application for students of Karpagam Academy of Higher Education (KAHE) to book one-hour slots on three campus football turfs.

### Key Features:
- Student booking (one per day, free of charge)
- Real-time availability checking
- Admin management dashboard
- Automated conflict prevention
- Complete audit trail
- Guest browsing mode
- Multi-step registration with academic profile

### Technology:
- **Mobile:** React Native 0.88.1 + Expo SDK 58
- **Backend:** Spring Boot 3.x + PostgreSQL 15+
- **Auth:** Firebase Authentication
- **Push:** Firebase Cloud Messaging
- **State:** AsyncStorage (Phase 1), REST API (Phase 2)

### Current Status:
- **Phase 1:** Mobile app with device-local MockAPI - IN PROGRESS (78 tests passing)
- **Phase 2:** Backend server integration - NOT STARTED
- **Phase 3:** Production deployment - NOT STARTED

### Critical Constraints:
- **100% FREE** - No payment gateway, no prices, no checkout
- **College-only access** - Verified @kahedu.edu.in email required
- **Asia/Kolkata timezone** - Never trust device clock
- **One booking per day** - Enforced via database constraints

---

## 2. PROJECT OVERVIEW

### 2.1 Problem Statement
Karpagam Academy students currently book turf slots manually, leading to:
- Double bookings and conflicts
- Lack of visibility into availability
- No fair allocation mechanism
- Administrative overhead for the sports office
- No audit trail for disputes

### 2.2 Solution
A mobile-first digital booking platform with:
- **Automated conflict prevention** via database constraints
- **Fair allocation** - one booking per student per day
- **Real-time availability** - see open slots instantly
- **Administrative controls** - block dates, manage turfs, review bookings
- **Complete audit trail** - every action logged
- **Guest browsing** - view turfs and availability without signing in

### 2.3 Core Principles

1. **100% Free**
   - No payment gateway integration
   - No prices anywhere in the system
   - No receipts or invoices
   - Booking is a free campus service

2. **College-Only Access**
   - Only @kahedu.edu.in emails can register
   - Verified college email required
   - Guest mode for browsing only

3. **Fair Allocation**
   - One active booking per student per day
   - Database-enforced uniqueness constraints
   - No favoritism or queue jumping

4. **Timezone Accuracy**
   - All times in Asia/Kolkata (UTC+5:30)
   - Never trust device clock for business rules
   - Server is authoritative for "today"

5. **Admin Accountability**
   - Every admin action logged
   - Audit log cannot be edited or deleted
   - Reason required for cancellations and blocks

### 2.4 Scope

**In Scope:**
- Mobile app (Android primary, iOS supported)
- Student booking flow
- Admin management interface
- Guest browsing mode
- Push notifications
- Email verification
- Academic profile management

**Out of Scope:**
- Payments or pricing
- Equipment rental
- Event ticketing
- Multi-turf tournaments
- Waitlists
- Recurring bookings

---

## 3. BUSINESS REQUIREMENTS

### 3.1 Who Can Use the System

**Students:**
- Must have verified college email (@kahedu.edu.in)
- One active booking per day
- Can cancel their own bookings anytime
- Can view their booking history
- Blocked students can sign in but cannot book

**Admins:**
- Sports office staff
- Added by existing admin or database seed
- Cannot self-register
- Full access to manage turfs, slots, bookings, students

**Guests:**
- Can browse turfs, photos, sports, amenities
- Can view dates and slot availability
- Cannot book, cannot view history
- No account required

### 3.2 Turfs and Slots

**Turfs:**
- 3 football turfs on campus
- Each has: name, description, photos, amenities, sports, open days
- Can be enabled/disabled by admin
- Each turf can have different slot times per weekday

**Slots:**
- **FIXED time slots** (not free-form)
- Default PM slots (admin-editable):
  - 15:30 - 16:30
  - 16:45 - 17:45
  - 18:00 - 19:00
  - 19:15 - 20:15
  - 20:30 - 21:30
  - 21:45 - 22:45
- Admin can add/edit/disable slots per turf per weekday
- **Each booking stores a snapshot** of slot start/end time
- Slot template changes never affect existing bookings

### 3.3 Booking Rules (Enforced Server-Side + Database Constraints)

**Core Rules:**
1. **One active booking per student per day**
   - Database constraint: `UNIQUE (student_id, date) WHERE status = 'confirmed'`
   - Cancelling frees the student to book again that day

2. **One booking per turf/date/slot**
   - Database constraint: `UNIQUE (turf_id, date, slot_id) WHERE status = 'confirmed'`
   - Simultaneous requests: exactly one succeeds

3. **Booking window: 7 days ahead** (configurable)
   - Students can book from today up to 7 days in the future
   - Setting stored in database, editable by admin

4. **Booking closes 15 minutes before slot start** (configurable)
   - Prevents last-minute bookings
   - Gives students time to arrive

5. **Past slots cannot be booked**
   - Checked against Asia/Kolkata time, not device clock

6. **Blocked slots cannot be booked**
   - Admin can block specific slots or entire dates
   - Reason shown to students

7. **Closed turfs cannot be booked**
   - Disabled turfs don't show in booking flow
   - Turfs closed on certain weekdays

8. **Blocked students cannot book**
   - Can sign in and view app
   - Booking button disabled
   - Block reason and end date shown

**Booking IDs:**
- Format: `BK-YYYY-NNNNNN` (e.g., BK-2026-000001)
- Sequential, human-readable
- Used in notifications and support

**Booking Status:**
- `confirmed` - Active booking
- `cancelled` - Student cancelled
- `cancelled_by_admin` - Admin cancelled (with reason)
- `completed` - Slot time has passed

### 3.4 Cancellation Rules

**Student Cancellation:**
- Can cancel their own confirmed booking anytime
- No deadline, no penalty
- Slot becomes available immediately
- Recorded in booking history

**Admin Cancellation:**
- Requires a reason (shown to student)
- Student is notified automatically
- Never counts against the student
- Used for: maintenance, weather, emergencies

**Bulk Cancellation:**
- When admin blocks a date with existing bookings
- All affected students notified with reason
- None are penalized

### 3.5 Admin Powers and Safeguards

**Admin Can:**
- Manage turfs: name, photos, amenities, open days, enable/disable
- Manage slots: add, edit, delete, enable/disable per turf per weekday
- View all bookings with filters (date, turf, student, status)
- Cancel bookings (with required reason)
- Move bookings (change turf, date, slot - with required reason)
- Create bookings for students
- Block slots or entire dates (with required reason)
- Block/unblock students (with reason and end date)
- Edit booking settings (daily limit, booking window)
- Verify student roll numbers
- Correct student academic records
- View audit log

**Safeguards:**
1. **Every admin action logged**
   - Actor, action, target, old value, new value, reason, timestamp
   - Logs cannot be edited or deleted from app
   - Stored permanently for audits

2. **Reason required for:**
   - Cancelling bookings
   - Moving bookings
   - Blocking students
   - Blocking slots/dates

3. **Role checked on every endpoint**
   - Hiding admin screens in app is NOT security
   - Server must verify admin role on every request

4. **Student notification automatic**
   - When booking moved or cancelled by admin
   - Includes reason and new details

5. **Bookings never deleted**
   - Only status changed
   - History preserved for statistics and disputes

6. **Respect rules when moving bookings**
   - Still cannot create double bookings
   - Still cannot exceed daily limit
   - Unless super-admin explicitly overrides (logged)

### 3.6 Notifications

**In-App Notifications:**
- Booking confirmed
- Booking cancelled (by student or admin)
- Booking moved by admin
- Slot blocked (affects existing booking)
- Suspension started/ended
- Profile verified

**Push Notifications:**
- 1 hour before slot start (reminder)
- Requires backend + Firebase Cloud Messaging
- Stubbed in Phase 1

**Notification Content:**
- Always includes: booking ID, turf, date, time
- For cancellations: reason
- For moves: old and new details

### 3.7 Conduct and Turf Rules

Shown on booking review screen and Help section:

1. **Footwear:** Turf-appropriate shoes only (studs/turf shoes/sports shoes)
2. **No food, glass bottles, smoking/vaping** on turf. Water allowed.
3. **Be on time** - arrive at slot start, leave at slot end for next group
4. **Respect equipment** - damage may be reported to college
5. **Follow staff instructions** - misconduct may lead to suspension
6. **Personal booking** - cannot transfer slot to someone else
7. **Agreement required** - must tick "I agree" before booking

### 3.8 Abuse Prevention

**Rate Limiting:**
- Login endpoints (per user and per IP)
- Booking endpoints (per user)
- Prevents bots and spam

**Failed Login Lockout:**
- Repeated failed logins temporarily lock account
- Requires admin unlock or time expiry

**Device Burst Detection:**
- One device cannot book for many accounts
- Log suspicious patterns for admin review

**Server-Side Validation:**
- Never trust the app
- Re-check eligibility, rules, slot availability on every request
- Database constraints are final authority

### 3.9 Data and Privacy

**Data Collected:**
- College email, name, roll number
- Department, programme, year (self-reported + verified)
- Booking history
- Device token for push notifications
- Admin audit trail

**Privacy Requirements:**
- Privacy Policy URL required for Play Store
- Terms of Service URL
- Account deletion option in Profile
- Personal data removed when account deleted
- Past bookings anonymized for statistics

**Data Retention:**
- Audit logs: minimum 1 year
- Booking history: 2 years, then anonymize
- Personal data: until account deletion requested

**Security:**
- Passwords hashed (bcrypt or Argon2)
- Never log tokens or passwords
- HTTPS only in production
- Database credentials in environment variables only

### 3.10 Edge Cases

**System Must Handle:**
1. Two students book same slot simultaneously → exactly one succeeds
2. Student books, cancels, books different slot same day → allowed
3. Slot template changes after bookings exist → old bookings unchanged
4. App opened across midnight → "today" from server clock (IST)
5. Phone clock wrong → never trust device time for rules
6. Slow/lost connection mid-booking → show "checking...", refetch status
7. Admin blocks date with existing bookings → bulk cancel with notification
8. Student suspended with future bookings → bookings remain (or cancelled based on policy)
9. Daylight savings → not applicable (Asia/Kolkata has no DST)

### 3.11 Messages (User-Facing)

Keep short and friendly:

- Already booked today: "You already have a booking today. Cancel it first to pick a different slot."
- Slot taken: "Someone just booked this slot. Please choose another."
- Suspended: "Booking is paused until {date}. {reason}"
- Wrong email: "Please sign in with your college email (@kahedu.edu.in)."
- Past slot: "This slot has already started. Please choose a future time."
- Booking closes soon: "Booking closes 15 minutes before the slot starts."
- Outside window: "You can book up to 7 days ahead."

### 3.12 Open Questions (Confirm Before Production)

1. **Email domain:** Is @kahedu.edu.in correct? Google or Microsoft sign-in?
2. **Slot times:** Confirm default PM slots. Any AM slots? Weekend differences?
3. **Sports:** Are all 3 turfs football, or different sports per turf?
4. **Booking window:** Confirm 7 days default.
5. **Staff bookings:** Can faculty/staff book, or students only?
6. **Admin hierarchy:** Who are the admins? Is there a super-admin role?
7. **Suspended students:** Keep or cancel their future bookings?
8. **Footwear rules:** Exact list of allowed footwear types?

---

## 4. SYSTEM ARCHITECTURE

### 4.1 High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     MOBILE CLIENTS                          │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │
│  │   Android    │  │      iOS     │  │   Expo Go    │     │
│  │   (Primary)  │  │  (Secondary) │  │  (Dev Mode)  │     │
│  └──────────────┘  └──────────────┘  └──────────────┘     │
└─────────────────────────────────────────────────────────────┘
                            ▲
                            │ HTTPS + JWT
                            │
┌─────────────────────────────────────────────────────────────┐
│                   FIREBASE SERVICES                         │
│  ┌──────────────────────┐  ┌──────────────────────┐       │
│  │   Authentication     │  │  Cloud Messaging     │       │
│  │  (Email/Password +   │  │  (Push Notifications)│       │
│  │   Google Sign-In)    │  │                      │       │
│  └──────────────────────┘  └──────────────────────┘       │
└─────────────────────────────────────────────────────────────┘
                            ▲
                            │
┌─────────────────────────────────────────────────────────────┐
│                   APPLICATION SERVER                        │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐ │
│  │             Spring Boot 3.x (Java 21)                │ │
│  │  ┌───────────┐  ┌───────────┐  ┌──────────────────┐ │ │
│  │  │    API    │  │  Business │  │   Auth Filter    │ │ │
│  │  │ Controller│──│   Logic   │──│  (JWT + Role)    │ │ │
│  │  └───────────┘  └───────────┘  └──────────────────┘ │ │
│  │                                                      │ │
│  │  ┌───────────┐  ┌───────────┐  ┌──────────────────┐ │ │
│  │  │   Rules   │  │   Queue   │  │   Audit Logger   │ │ │
│  │  │  Engine   │  │ (Serial)  │  │                  │ │ │
│  │  └───────────┘  └───────────┘  └──────────────────┘ │ │
│  └──────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
                            ▲
                            │ JDBC
┌─────────────────────────────────────────────────────────────┐
│                   POSTGRESQL DATABASE                       │
│                                                             │
│  Tables:                                                    │
│  • users          • bookings        • notifications        │
│  • turfs          • slot_templates  • audit_log            │
│  • settings       • blocked_slots                          │
│                                                             │
│  Constraints:                                               │
│  • UNIQUE (student_id, date) WHERE status = 'confirmed'    │
│  • UNIQUE (turf_id, date, slot_id) WHERE status = 'confirmed'│
└─────────────────────────────────────────────────────────────┘
```

### 4.2 Phase 1 Architecture (Current)

```
┌─────────────────────────────────────────────────────────────┐
│                     MOBILE APP                              │
│  ┌──────────────────────────────────────────────────────┐  │
│  │               React Native + Expo                    │  │
│  │  ┌────────────┐  ┌────────────┐  ┌────────────────┐ │  │
│  │  │  Screens   │  │    UI      │  │  SessionProvider│ │  │
│  │  └────────────┘  └────────────┘  └────────────────┘ │  │
│  │        │               │                  │          │  │
│  │        └───────────────┴──────────────────┘          │  │
│  │                        │                             │  │
│  │                  ┌─────▼──────┐                      │  │
│  │                  │  api.ts    │  Interface Only      │  │
│  │                  │ (Contract) │                      │  │
│  │                  └─────┬──────┘                      │  │
│  │                        │                             │  │
│  │                  ┌─────▼──────┐                      │  │
│  │                  │  mockApi   │  Phase 1 Impl        │  │
│  │                  │   +Rules   │                      │  │
│  │                  └─────┬──────┘                      │  │
│  │                        │                             │  │
│  │                  ┌─────▼──────┐                      │  │
│  │                  │ AsyncStorage│  Device-Local       │  │
│  │                  │  (kahe_v1) │                      │  │
│  │                  └────────────┘                      │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘

• Bookings stored per-device only
• Uniqueness enforced on this device only
• Auth is simulated (local password verifier)
• Guest mode supported
• 78 automated tests passing
```

### 4.3 Phase 2 Architecture (Planned)

```
Phase 2 changes ONLY the data layer:

┌─────────────────────────────────────────────────────────────┐
│                     MOBILE APP                              │
│  ┌──────────────────────────────────────────────────────┐  │
│  │               Screens + UI (UNCHANGED)               │  │
│  │                        │                             │  │
│  │                  ┌─────▼──────┐                      │  │
│  │                  │  api.ts    │  Interface (SAME)    │  │
│  │                  │ (Contract) │                      │  │
│  │                  └─────┬──────┘                      │  │
│  │                        │                             │  │
│  │                  ┌─────▼──────┐                      │  │
│  │                  │  httpApi   │  NEW: HTTP Client    │  │
│  │                  │   (REST)   │  Axios/Fetch         │  │
│  │                  └─────┬──────┘                      │  │
│  │                        │ HTTPS + JWT                 │  │
│  └────────────────────────┼─────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
               ┌─────────────────────────┐
               │   Spring Boot Server    │
               │   + PostgreSQL          │
               └─────────────────────────┘

• Screens unchanged
• Swap mockApi.ts for httpApi.ts behind api.ts interface
• Server enforces all rules + DB constraints
• Firebase auth becomes authoritative
```

### 4.4 Data Flow

**Student Booking Flow:**
```
1. User taps "Book Now" on slot card
   ↓
2. Screen calls api.createBooking({ turfId, sport, date, slotId })
   ↓
3. api.ts forwards to mockApi (Phase 1) or httpApi (Phase 2)
   ↓
4. Rules checked:
   - Student has no active booking today?
   - Slot not already booked?
   - Slot not in the past?
   - Booking window not exceeded?
   - Slot not blocked?
   - Student not suspended?
   ↓
5. If all pass:
   - Create booking record
   - Return { booking }
   ↓
6. Screen navigates to confirmation
   ↓
7. Notification created: "Booking confirmed"
```

**Admin Block Slot Flow:**
```
1. Admin selects date range + turf on Availability screen
   ↓
2. Screen calls api.createBlockedSlot({ turfId, date, slotId, reason })
   ↓
3. Server/mockApi:
   - Check admin role
   - Find existing bookings for blocked slots
   - Prompt admin to confirm bulk cancellation
   ↓
4. If confirmed:
   - Create blocked_slots record
   - Cancel all affected bookings (status = 'cancelled_by_admin')
   - Create notifications for each student
   - Log audit entry
   ↓
5. Return success
   ↓
6. Screen shows "3 bookings cancelled, students notified"
```

### 4.5 Architecture Guardrails (Enforced)

**Separation of Concerns:**
1. Screens call data **only** through `src/services/api.ts`
2. Screens never import storage, Firebase, or HTTP directly
3. `SessionProvider` is the **only** auth source
4. Business rules live in `src/rules.ts` (Phase 1) + server (Phase 2)
5. All times from `src/utils/date.ts` (Asia/Kolkata only)

**Phase 1 → Phase 2 Transition:**
1. `mockApi.ts` replaced by `httpApi.ts`
2. Same `api.ts` interface - screens unchanged
3. Same types (`src/types/index.ts`) - no breaking changes
4. AsyncStorage remains for session token only

**Configuration:**
1. Server address = `API_BASE_URL` (single source)
2. Secrets only in `.env`, never committed
3. Firebase config from environment variables
4. Business settings stored as data, never hard-coded

---

## 5. TECHNOLOGY STACK

### 5.1 Mobile Application

**Core Framework:**
- **React Native:** 0.88.1
- **Expo SDK:** 58.1.0
- **Expo Router:** 58.0.33 (file-based routing)
- **React:** 19.3.0
- **TypeScript:** 6.0.3

**State & Data:**
- **AsyncStorage:** 2.2.0 (device-local persistence)
- **Firebase SDK:** 13.4.0 (auth + push)
- **Custom API layer:** `src/services/api.ts` interface

**UI & Animation:**
- **React Native Reanimated:** 4.7.1 (native driver)
- **Expo Linear Gradient:** 58.0.4
- **Expo Blur:** 58.0.6
- **React Native SVG:** 15.16.0
- **@expo/vector-icons:** 15.0.3

**Navigation:**
- **Expo Router:** File-based routing in `app/` directory
- **React Navigation:** (bundled with Expo Router)
- **Safe Area Context:** 5.11.1

**Developer Tools:**
- **ESLint:** 9.0.0 (expo config)
- **TypeScript Compiler:** 6.0.3
- **Custom Test Runner:** `run-tests.ts` (78 tests passing)

**Build & Distribution:**
- **EAS Build:** For cloud builds and signing
- **EAS Submit:** For store submissions
- **EAS Update:** For OTA updates

### 5.2 Backend Server (Phase 2)

**Application Framework:**
- **Spring Boot:** 3.3.x
- **Java:** 21 LTS
- **Build Tool:** Maven or Gradle

**Database:**
- **PostgreSQL:** 15+ (primary database)
- **Flyway:** Database migrations
- **Spring Data JPA:** ORM
- **HikariCP:** Connection pooling

**Security:**
- **Spring Security:** Authentication & authorization
- **JWT:** Stateless auth tokens
- **BCrypt:** Password hashing
- **HTTPS:** TLS 1.3 in production

**API:**
- **Spring Web:** REST endpoints
- **Jackson:** JSON serialization
- **OpenAPI/Swagger:** API documentation

**Additional Libraries:**
- **Lombok:** Reduce boilerplate
- **MapStruct:** DTO mapping
- **Validation API:** Input validation

### 5.3 Infrastructure (Phase 3)

**Hosting Options:**
- **Cloud:** AWS, Google Cloud, or Azure
- **On-Premise:** College data center
- **Containerized:** Docker + Kubernetes (optional)

**Database:**
- **PostgreSQL RDS** (AWS) or equivalent
- **Automated backups:** Daily
- **Point-in-time recovery:** Enabled

**Monitoring:**
- **Application:** Spring Boot Actuator
- **Logs:** Centralized logging (ELK stack or CloudWatch)
- **Metrics:** Prometheus + Grafana (optional)
- **Uptime:** Pingdom, UptimeRobot, or similar

**CI/CD:**
- **Mobile:** EAS Build + Submit
- **Backend:** GitHub Actions or GitLab CI
- **Testing:** Automated on every PR

### 5.4 Third-Party Services

**Firebase:**
- **Authentication:** Email/password + Google Sign-In
- **Cloud Messaging:** Push notifications
- **Free tier:** Sufficient for college use case

**Analytics (Optional):**
- **Google Analytics for Firebase:** User behavior
- **Crashlytics:** Crash reporting

**Email (Optional):**
- **SendGrid or AWS SES:** Transactional emails
- **Firebase Auth emails:** Password reset, verification

---

## 6. APPLICATION STRUCTURE

### 6.1 Mobile App Directory Layout

```
app/
├── app/                          # Expo Router routes (file-based)
│   ├── (auth)/                   # Pre-dashboard auth flow
│   │   ├── splash.tsx            # Universal opener (Get Started)
│   │   ├── login.tsx             # Login with email/password
│   │   ├── register.tsx          # 4-step registration
│   │   ├── verify-email.tsx      # Email verification
│   │   ├── forgot-password.tsx   # Password reset
│   │   └── _layout.tsx           # Auth stack navigator
│   │
│   ├── (tabs)/                   # Student main tabs
│   │   ├── index.tsx             # Home (turfs list)
│   │   ├── bookings.tsx          # My Bookings list
│   │   ├── notifications.tsx     # Notifications list
│   │   ├── profile.tsx           # Profile & settings
│   │   └── _layout.tsx           # Tab navigator
│   │
│   ├── (admin)/                  # Admin-only routes
│   │   ├── dashboard.tsx         # Admin dashboard
│   │   ├── bookings.tsx          # All bookings (filtered)
│   │   ├── booking-detail.tsx    # Edit/cancel booking
│   │   ├── turfs.tsx             # Manage turfs
│   │   ├── edit-turf.tsx         # Edit turf details
│   │   ├── availability.tsx      # Block slots/dates
│   │   ├── students.tsx          # Manage students
│   │   ├── settings.tsx          # App settings + audit log
│   │   └── _layout.tsx           # Admin stack navigator
│   │
│   ├── booking/                  # Booking flow
│   │   ├── slot-picker.tsx       # Pick date + slot
│   │   ├── summary.tsx           # Review booking
│   │   ├── [id].tsx              # Booking details
│   │   └── confirmed/[id].tsx    # Confirmation screen
│   │
│   ├── turf/[id].tsx             # Turf details
│   ├── profile/edit.tsx          # Edit profile
│   ├── _layout.tsx               # Root layout
│   └── index.tsx                 # Entry redirect
│
├── src/
│   ├── auth/
│   │   └── session.tsx           # SessionProvider (single auth source)
│   │
│   ├── services/
│   │   ├── api.ts                # API interface (contract)
│   │   ├── mockApi.ts            # Phase 1 implementation
│   │   ├── storage.ts            # AsyncStorage wrapper
│   │   ├── firebase.ts           # Firebase helpers
│   │   └── password.ts           # Password hashing (Phase 1)
│   │
│   ├── types/
│   │   └── index.ts              # All TypeScript types
│   │
│   ├── ui/
│   │   ├── auth/                 # Auth UI components
│   │   │   ├── AuthBackdrop.tsx
│   │   │   ├── AuthScreen.tsx
│   │   │   ├── AuthField.tsx
│   │   │   ├── Stepper.tsx
│   │   │   ├── SuccessOverlay.tsx
│   │   │   ├── KaheLoader.tsx
│   │   │   ├── BrandMark.tsx
│   │   │   └── GuestPrompt.tsx
│   │   │
│   │   ├── index.ts              # Shared UI components
│   │   ├── format.ts             # Formatting helpers
│   │   └── assets.ts             # Asset references
│   │
│   ├── academic/
│   │   ├── catalogue.ts          # Programme definitions
│   │   └── standing.ts           # Academic year/semester calculation
│   │
│   ├── features/
│   │   ├── splash/
│   │   │   └── timeline.ts       # Launch animation timeline
│   │   └── onboarding/
│   │       └── content.ts        # Onboarding slide content
│   │
│   ├── utils/
│   │   └── date.ts               # Asia/Kolkata date helpers
│   │
│   ├── rules.ts                  # Business rules engine
│   ├── config.ts                 # App configuration
│   ├── theme.ts                  # Design tokens
│   ├── content.ts                # Static content
│   └── test-helpers.ts           # Testing utilities
│
├── assets/
│   ├── kahe-logo.png             # Brand logo
│   ├── login-bg.png              # Campus turf photo
│   ├── turf1/                    # Turf 1 gallery
│   │   ├── 01.png
│   │   ├── 02.png
│   │   ├── 03.png
│   │   └── 04.png
│   ├── turf-a.jpg                # Turf 2 photo
│   ├── turf-b.jpg                # Turf 3 photo
│   ├── turf-c.jpg                # Additional turf photo
│   ├── icon.png                  # App icon
│   ├── adaptive-icon.png         # Android adaptive icon
│   ├── splash.png                # Native splash screen
│   └── favicon.png               # Web favicon
│
├── .env                          # Environment variables (NOT COMMITTED)
├── .gitignore
├── app.json                      # Expo configuration
├── package.json                  # Dependencies
├── tsconfig.json                 # TypeScript config
├── tsconfig.test.json            # Test TypeScript config
├── eslint.config.js              # ESLint config
├── run-tests.ts                  # Custom test runner
└── README.md                     # App documentation
```

### 6.2 Backend Server Structure (Phase 2)

```
server/
├── src/main/java/edu/kahe/turf/
│   ├── TurfBookingApplication.java
│   │
│   ├── config/
│   │   ├── SecurityConfig.java       # Spring Security + JWT
│   │   ├── WebConfig.java            # CORS, interceptors
│   │   └── DatabaseConfig.java       # JPA, connection pool
│   │
│   ├── controller/
│   │   ├── AuthController.java       # POST /api/auth/login, /register
│   │   ├── StudentController.java    # Student booking endpoints
│   │   ├── AdminController.java      # Admin management endpoints
│   │   ├── TurfController.java       # Turf CRUD
│   │   └── NotificationController.java
│   │
│   ├── service/
│   │   ├── AuthService.java          # Authentication logic
│   │   ├── BookingService.java       # Booking rules + creation
│   │   ├── TurfService.java          # Turf management
│   │   ├── AdminService.java         # Admin operations
│   │   ├── NotificationService.java  # Push notifications
│   │   └── AuditService.java         # Audit logging
│   │
│   ├── repository/
│   │   ├── UserRepository.java
│   │   ├── BookingRepository.java
│   │   ├── TurfRepository.java
│   │   ├── SlotTemplateRepository.java
│   │   ├── BlockedSlotRepository.java
│   │   ├── AuditLogRepository.java
│   │   └── NotificationRepository.java
│   │
│   ├── model/
│   │   ├── User.java
│   │   ├── Booking.java
│   │   ├── Turf.java
│   │   ├── SlotTemplate.java
│   │   ├── BlockedSlot.java
│   │   ├── Settings.java
│   │   ├── AuditLog.java
│   │   └── Notification.java
│   │
│   ├── dto/
│   │   ├── LoginRequest.java
│   │   ├── LoginResponse.java
│   │   ├── BookingRequest.java
│   │   ├── BookingResponse.java
│   │   └── ErrorResponse.java
│   │
│   ├── security/
│   │   ├── JwtTokenProvider.java     # JWT generation/validation
│   │   ├── JwtAuthFilter.java        # Request filter
│   │   └── UserPrincipal.java        # Authenticated user
│   │
│   ├── exception/
│   │   ├── GlobalExceptionHandler.java
│   │   ├── BookingException.java
│   │   ├── AuthException.java
│   │   └── ValidationException.java
│   │
│   └── util/
│       ├── DateUtils.java            # Asia/Kolkata helpers
│       └── BookingRules.java         # Rule validation
│
├── src/main/resources/
│   ├── application.yml               # Spring Boot config
│   ├── application-dev.yml           # Development profile
│   ├── application-prod.yml          # Production profile
│   └── db/migration/                 # Flyway migrations
│       ├── V1__initial_schema.sql
│       ├── V2__seed_turfs.sql
│       └── V3__seed_admin.sql
│
├── src/test/java/
│   ├── BookingServiceTest.java
│   ├── BookingRulesTest.java
│   ├── AuthControllerTest.java
│   └── IntegrationTest.java
│
├── pom.xml                           # Maven dependencies
└── README.md
```

---

## 7. USER ROLES & PERMISSIONS

### 7.1 Student Role

**Can:**
- Browse turfs (photos, sports, amenities, open days)
- View real-time slot availability
- Book one slot per day (up to 7 days ahead)
- Cancel their own confirmed bookings anytime
- View their booking history
- Receive notifications (booking confirmed, cancelled, moved, reminder)
- Edit their profile (name only)
- Request account deletion

**Cannot:**
- Book more than one slot per day
- Book past slots
- Book blocked slots
- Book disabled turfs
- Book beyond the 7-day window
- Book within 15 minutes of slot start
- Access admin routes
- View other students' bookings
- Modify system settings

**When Blocked:**
- Can sign in and browse
- Cannot create bookings
- See block reason and end date
- All other features work normally

### 7.2 Admin Role

**Can:**
- Everything students can do, plus:
- View all bookings (with filters)
- Cancel any booking (with required reason)
- Move bookings (with required reason)
- Create bookings for students
- Manage turfs (create, edit, enable/disable, delete)
- Manage slots (add, edit, enable/disable, delete per turf per weekday)
- Block slots or entire dates (with required reason)
- Block/unblock students (with reason and end date)
- Search and filter students
- View student booking history
- Verify student roll numbers
- Correct student academic records (with required reason)
- Edit app settings (daily limit, booking window)
- View audit log (all admin actions)

**Cannot:**
- Delete audit log entries
- Edit audit log entries
- Delete booking records (only change status)
- Bypass uniqueness constraints (without explicit override)

**Restrictions:**
- Every action logged to audit_log
- Reason required for cancellations, moves, blocks
- Role verified on every endpoint (server-side)
- Cannot create more admins from app (database only)

### 7.3 Guest Role

**Can:**
- Browse turfs (photos, sports, amenities)
- View slot availability for any date/turf
- Navigate to registration or login

**Cannot:**
- Create bookings
- View booking history
- Receive notifications
- Access profile
- Access admin routes

**Implementation:**
- No user record created
- No Firebase authentication
- Session type = `GuestSession`
- All booking/admin endpoints return 401

### 7.4 Super Admin (Optional)

**Future Role:**
- Override uniqueness constraints (logged)
- Manage admin accounts
- Export audit logs
- System maintenance mode
- Bulk operations

**Not Implemented in Phase 1-2**

---

## 8. FEATURE SPECIFICATIONS

### 8.1 Authentication & Onboarding

#### 8.1.1 Universal Opener (Splash Screen)

**Purpose:** First screen on app launch, brand introduction

**Elements:**
- Full-bleed campus turf photo (login-bg.png)
- Smooth top and bottom scrims (28 compounding bands)
- White "KAHE TURF" brand pill with green football badge
- Dark "CAMPUS SPORTS" pill
- "KAHE SPORTS ARENA" eyebrow text
- "CAMPUS TURF BOOKING" headline
- Subtitle
- White "GET STARTED →" button (56px height)
- "3 Turfs • Live Slots" footer

**Animation:**
- Photo motion: subtle zoom (1.0 → 1.05 scale)
- Header, copy, CTA animate in sequence
- Native driver (smooth 60fps)
- Skipped when reduced motion enabled

**Behavior:**
- Signed-in user → redirect to Dashboard/Admin
- Not signed in → show Get Started button
- Tap button → navigate to Login

**File:** `app/(auth)/splash.tsx`

#### 8.1.2 Login

**Purpose:** Sign in with college email

**Fields:**
- Email (validated against @kahedu.edu.in)
- Password (with visibility toggle)

**Validation:**
- Email format check
- Domain check (@kahedu.edu.in required)
- Both fields required
- Inline error messages

**Actions:**
- "Sign In" button
- "Forgot Password?" link
- "Create an Account" link
- "Explore as Guest" button
- Development-only: "Staff Sign In" (admin@kahedu.edu.in)

**States:**
- Idle: form enabled
- Loading: button shows spinner, form disabled
- Error: error message below form
- Success: navigate to Dashboard/Admin

**Phase 1 (Local Mode):**
- Test accounts: student1@kahedu.edu.in, student2@kahedu.edu.in, admin@kahedu.edu.in
- Password: use the configured demo password.
- Any non-empty password accepted (simulated)

**Phase 2 (Firebase):**
- Real Firebase Auth email/password
- Google Sign-In (if configured)
- Password verification enforced

**File:** `app/(auth)/login.tsx`

#### 8.1.3 Registration

**Purpose:** Create new student account

**Flow:** 4 steps with stepper indicator

**Step 1: Personal Information**
- Full Name (required, 2-100 characters)
- College Email (required, @kahedu.edu.in)
- Validation: domain check, format check

**Step 2: Academic Information**
- Roll Number (required, format: YYPROGSERIAL, e.g., 25BTAD002)
- Department (dropdown)
- Degree Type (UG/PG)
- Programme (dropdown, filtered by degree)
- Admission Year (required)
- Suggested Year/Semester (auto-calculated from calendar)
- Option to override suggestion
- Graduation Year (auto-calculated)

**Step 3: Password**
- Password (8+ chars, uppercase, lowercase, number)
- Confirm Password (must match)
- Strength meter (weak/fair/strong)

**Step 4: Review**
- Show all entered information
- "I agree to the turf rules" checkbox (required)
- "Create Account" button

**Validation:**
- Roll number parsing (year + programme code + serial)
- Unrecognized programme code accepted but flagged for admin review
- Email uniqueness (checked on submit)
- Password strength enforced

**Success:**
- Account created
- Navigate to Email Verification
- Welcome notification sent

**File:** `app/(auth)/register.tsx`

#### 8.1.4 Email Verification

**Purpose:** Confirm college email ownership

**Display:**
- "Check your email" message
- Email address shown
- "Resend verification email" button
- "I've verified, continue" button

**Phase 1 (Local Mode):**
- Shows "Verification simulated (Firebase not configured)"
- "Continue" immediately proceeds
- `emailVerificationSimulated = true` on profile

**Phase 2 (Firebase):**
- Real verification email sent
- "Continue" checks Firebase verification state
- Blocks until verified
- Auto-refresh every 5 seconds

**File:** `app/(auth)/verify-email.tsx`

#### 8.1.5 Forgot Password

**Purpose:** Reset forgotten password

**Fields:**
- Email (required, @kahedu.edu.in)

**Action:**
- "Send Reset Link" button

**Phase 1:** Shows "Not implemented (Firebase required)"
**Phase 2:** Sends Firebase password reset email

**File:** `app/(auth)/forgot-password.tsx`

#### 8.1.6 Guest Mode

**Purpose:** Browse without account

**Activation:** Tap "Explore as Guest" on Login

**Features:**
- View turfs list
- View turf details (photos, sports, amenities)
- View slot availability for any date
- See "Sign in to book" message on slots

**Restrictions:**
- Cannot book
- Cannot view history
- No notifications
- No profile
- Profile tab shows "Guest" panel with "Sign in" button

**Implementation:**
- `api.createGuestSession()` returns `GuestSession`
- No user record created
- Session stored in AsyncStorage
- API layer rejects booking/admin calls with 401

### 8.2 Student Features

#### 8.2.1 Home (Turfs List)

**Purpose:** Browse available turfs

**Display:**
- List of 3 turfs
- Each card shows:
  - Turf photo
  - Turf name
  - Sports (Football, Cricket, etc.)
  - Open days (Mon-Sat)
  - Amenities (5 icons)
  - "Book Now" button

**Actions:**
- Tap card → navigate to Turf Details
- Tap "Book Now" → navigate to Booking Flow

**Guest Mode:**
- See turfs, but "Book Now" shows "Sign in to book"

**File:** `app/(tabs)/index.tsx`

#### 8.2.2 Turf Details

**Purpose:** Full turf information

**Display:**
- Photo gallery (swipeable)
- Turf name and description
- Sports list
- Amenities (5 items with icons)
- Open days
- "Check Availability" button

**Actions:**
- Tap "Check Availability" → navigate to Booking Flow

**File:** `app/turf/[id].tsx`

#### 8.2.3 Booking Flow

**Purpose:** Book a slot

**Step 1: Pick Sport, Date, Slot**
- Sport picker (Football, Cricket, etc.)
- Date picker (today + 7 days, only open days)
- Slot cards (6 PM slots by default)
- Each slot shows:
  - Time (15:30 - 16:30)
  - Status (Available / Booked / Blocked)
  - Blocked reason if applicable
- Validation:
  - Past slots disabled
  - Booked slots disabled
  - Blocked slots disabled
  - Slots closing within 15 min disabled

**Step 2: Review**
- Show selected:
  - Turf name and photo
  - Sport
  - Date
  - Time
- Turf rules (scrollable)
- "I agree to the turf rules" checkbox (required)
- "Confirm Booking" button

**Step 3: Confirmation**
- Success message
- Booking ID (BK-2026-000123)
- Turf, sport, date, time
- "View Booking" button → Booking Details
- "Book Another" button → Home

**Errors:**
- Already booked today → "You already have a booking today. Cancel it first."
- Slot just taken → "Someone just booked this slot. Please choose another."
- Student blocked → "Booking is paused until {date}. {reason}"

**Files:**
- `app/booking/slot-picker.tsx`
- `app/booking/summary.tsx`
- `app/booking/confirmed/[id].tsx`

#### 8.2.4 My Bookings

**Purpose:** View booking history

**Display:**
- List of bookings (newest first)
- Tabs: Upcoming / Past
- Each card shows:
  - Turf name
  - Sport
  - Date and time
  - Status badge (Confirmed / Cancelled / Completed)
  - Booking ID

**Actions:**
- Tap card → navigate to Booking Details

**Empty State:**
- "No bookings yet"
- "Book your first slot" button → Home

**File:** `app/(tabs)/bookings.tsx`

#### 8.2.5 Booking Details

**Purpose:** View booking, cancel if needed

**Display:**
- Booking ID
- Status badge
- Turf photo
- Turf name
- Sport
- Date and time
- Booked on (timestamp)
- Cancelled on (if applicable)
- Cancel reason (if admin cancelled)
- Status timeline:
  - Booked (timestamp)
  - Cancelled (timestamp, if applicable)

**Actions:**
- "Cancel Booking" button (only if status = confirmed)
- Confirmation dialog: "Are you sure? This slot will be available to others."
- Cancel successful → update status, navigate back

**File:** `app/booking/[id].tsx`

#### 8.2.6 Notifications

**Purpose:** View all notifications

**Display:**
- List of notifications (newest first)
- Each item shows:
  - Icon (varies by type)
  - Title
  - Body
  - Timestamp (relative: "2 hours ago")
  - Read/unread indicator

**Types:**
- Booking confirmed
- Booking cancelled (by student or admin)
- Booking moved by admin
- Slot blocked (affects existing booking)
- Suspension started
- Suspension ended
- Profile verified

**Actions:**
- Tap notification → mark as read
- If has bookingId → navigate to Booking Details

**Empty State:**
- "No notifications yet"

**File:** `app/(tabs)/notifications.tsx`

#### 8.2.7 Profile

**Purpose:** View/edit profile, settings, help

**Display:**
- Profile photo (placeholder or initial)
- Name
- Email
- Roll number
- Programme (Year X, Semester Y)
- Academic status (Active / Completed / Pending Verification)
- Verification badge (if verified)

**Sections:**
- **Account:**
  - Edit Profile (name only)
  - Change Password (Phase 2)
  - Request Account Deletion (Phase 2)
- **Information:**
  - Help & FAQs
  - Privacy Policy (opens URL)
  - Terms of Service (opens URL)
  - About (app version, college info)
- **Actions:**
  - Sign Out

**Guest Mode:**
- Shows "Browsing as Guest"
- "Sign In" button
- "Create Account" button
- Help and About only

**File:** `app/(tabs)/profile.tsx`

### 8.3 Admin Features

#### 8.3.1 Admin Dashboard

**Purpose:** Overview and quick actions

**Display:**
- Today's stats:
  - Total bookings today
  - Active bookings (confirmed)
  - Cancelled today
  - Students active today
- Next bookings (5 upcoming):
  - Student name
  - Turf, sport
  - Time
  - Tap to view details
- Quick actions:
  - View All Bookings
  - Block a Date
  - Manage Turfs
  - View Students

**File:** `app/(admin)/dashboard.tsx`

#### 8.3.2 All Bookings

**Purpose:** Search, filter, manage bookings

**Filters:**
- Date (picker)
- Status (All / Confirmed / Cancelled / Completed)
- Turf (All / Turf 1 / Turf 2 / Turf 3)
- Sport (All / Football / Cricket)
- Search (student name or booking ID)

**Display:**
- List of bookings (newest first)
- Each row shows:
  - Booking ID
  - Student name
  - Turf, sport
  - Date and time
  - Status badge

**Actions:**
- Tap row → navigate to Booking Detail (admin view)

**File:** `app/(admin)/bookings.tsx`

#### 8.3.3 Admin Booking Detail

**Purpose:** Edit or cancel booking

**Display:**
- All booking info (same as student view)
- Plus: student email, student ID

**Actions:**
- **Cancel Booking:**
  - Reason required (text field)
  - Confirmation dialog
  - On confirm: cancel, log audit, notify student
- **Move Booking:**
  - New turf (dropdown)
  - New date (picker)
  - New slot (dropdown, only available slots)
  - Reason required
  - Validation: no double booking, respects daily limit
  - On confirm: update booking, log audit, notify student
- **Edit Sport:**
  - Sport picker
  - Reason required
  - On confirm: update, log audit

**File:** `app/(admin)/booking-detail.tsx`

#### 8.3.4 Manage Turfs

**Purpose:** Enable/disable turfs, edit details

**Display:**
- List of 3 turfs
- Each card shows:
  - Photo
  - Name
  - Sports
  - Open days
  - Enabled/Disabled toggle
  - Edit button

**Actions:**
- **Toggle Enabled:**
  - Confirmation if disabling with future bookings
  - On confirm: update turf, log audit
- **Edit Turf:**
  - Navigate to Edit Turf screen
  - Fields: name, description, sports, amenities, open days
  - Save changes → log audit

**File:** `app/(admin)/turfs.tsx`
**Edit:** `app/(admin)/edit-turf.tsx`

#### 8.3.5 Availability (Block Slots/Dates)

**Purpose:** Block slots for maintenance, events, weather

**Display:**
- List of blocked slots/dates
- Each shows:
  - Turf
  - Date (or "All dates" if recurring)
  - Slot (or "All day" if whole date blocked)
  - Reason
  - Blocked by (admin name)
  - Delete button

**Actions:**
- **Block Slot:**
  - Turf picker
  - Date picker (or "All future")
  - Slot picker (or "All slots")
  - Reason (required)
  - On submit:
    - Find existing bookings for blocked slots
    - If any exist, confirm bulk cancellation
    - Create blocked_slots record
    - Cancel affected bookings
    - Notify students
    - Log audit
- **Delete Block:**
  - Confirmation dialog
  - On confirm: delete record, log audit

**Slot Management:**
- **Add Slot:**
  - Turf picker
  - Weekday picker
  - Start time, end time
  - Validation: no overlap with existing slots
  - On submit: create slot_template, log audit
- **Edit Slot:**
  - Change start/end time
  - Enable/disable
  - Validation: no overlap
  - Note: does not affect existing bookings (they store snapshot)
  - On submit: update template, log audit
- **Delete Slot:**
  - Confirmation if future bookings exist
  - On confirm: delete template, log audit

**File:** `app/(admin)/availability.tsx`

#### 8.3.6 Manage Students

**Purpose:** Search, block, verify students

**Filters:**
- Search (name, email, roll number)
- Blocked (All / Blocked / Active)
- Department (dropdown)
- Needs Verification (checkbox)

**Display:**
- List of students
- Each row shows:
  - Name
  - Roll number
  - Department, programme
  - Year, semester
  - Status (Active / Blocked / Needs Verification)
  - Actions button

**Actions Menu:**
- View Booking History
- Block Student (if active)
- Unblock Student (if blocked)
- Verify Roll Number
- Correct Academic Record
- Flag for Review

**Block Student:**
- Reason (required)
- Block until (date picker, optional)
- On confirm: update user, log audit, notify student

**Verify Roll Number:**
- Confirmation dialog
- Note field (optional)
- On confirm: set rollNumberVerified = true, log audit

**Correct Academic Record:**
- Current year (dropdown 1-5)
- Current semester (dropdown 1-2)
- Reason (required)
- On confirm: update user, log audit

**Flag for Review:**
- Reason (required)
- On confirm: set verificationNote, log audit

**File:** `app/(admin)/students.tsx`

#### 8.3.7 Settings

**Purpose:** App configuration and audit log

**Sections:**

**Booking Rules (Editable):**
- Daily Limit (number input, default 1)
- Booking Window Days (number input, default 7)
- Booking Closes Minutes Before Start (number input, default 15)
- Save button → update settings, log audit

**Recent Admin Activity:**
- 10 newest audit log entries
- Each shows:
  - Admin name
  - Action (e.g., "Cancelled booking")
  - Target (e.g., "BK-2026-000123")
  - Reason
  - Timestamp
- "View Full Audit Log" button (Phase 2)

**Admin Profile:**
- Name
- Email
- Role
- Sign Out button

**File:** `app/(admin)/settings.tsx`

---

## 9. BUSINESS RULES ENGINE