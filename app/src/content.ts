/**
 * Static student-facing copy. Describes the existing rules in POLICIES.md —
 * it does not add or change any business rule.
 */

export const TURF_RULES = [
  "Only turf-appropriate footwear is allowed on the pitch.",
  "No food, glass bottles, smoking or vaping. Water is allowed.",
  "Arrive on time and vacate the turf at the end of your slot.",
  "Booking is personal — do not pass your slot to another student.",
];

export type InfoDoc = {
  title: string;
  subtitle: string;
  sections: { heading: string; body: string }[];
};

export const INFO_DOCS: Record<"help" | "privacy" | "terms" | "about", InfoDoc> = {
  help: {
    title: "Help & Support",
    subtitle: "Booking, check-in and turf rules",
    sections: [
      {
        heading: "Booking a slot",
        body: "Sign in with your college email, choose one of the three campus turfs, pick a sport, then a date and one fixed hourly slot. Bookings are free and limited to one per student per day.",
      },
      {
        heading: "Check-in",
        body: "Open your booking and show the QR pass at the turf gate. Check-in opens 15 minutes before your slot starts and closes 15 minutes after. Booking closes 15 minutes before the slot starts.",
      },
      {
        heading: "Cancelling",
        body: "You can cancel from the booking details screen until 2 hours before your slot. The slot is released immediately. After the cutoff, contact the sports office.",
      },
      {
        heading: "Turf rules",
        body: TURF_RULES.join(" "),
      },
      {
        heading: "Need more help?",
        body: "The KAHE Sports Office manages turf bookings, student access and cancellations. Contact the office through your department or the campus sports desk.",
      },
    ],
  },
  privacy: {
    title: "Privacy Policy",
    subtitle: "How your data is used",
    sections: [
      {
        heading: "What we collect",
        body: "Your college email, name, student ID, department and year (where provided), plus your bookings and check-in history. We collect the minimum needed to run campus turf bookings.",
      },
      {
        heading: "How it is used",
        body: "Your details are used to verify eligibility, prevent duplicate bookings, show your booking pass and let the sports office manage the turfs. Administrators only see the data required to manage bookings.",
      },
      {
        heading: "Retention",
        body: "Booking and audit history is retained for campus reporting and then anonymised. Passwords and session tokens are never shown in the app or written to logs.",
      },
      {
        heading: "Your choices",
        body: "You can request account deletion from the sports office. Past bookings are kept anonymised for usage statistics.",
      },
    ],
  },
  terms: {
    title: "Terms & Conditions",
    subtitle: "Using Karpagam Campus Turf",
    sections: [
      {
        heading: "Eligibility",
        body: "Access is limited to verified KAHE college email accounts. Student accounts are created and managed by the sports office; self-registration as an administrator is not possible.",
      },
      {
        heading: "Bookings",
        body: "Bookings are free. Each booking is one fixed slot on one turf. Only one active booking per student per day is allowed, and a slot can be held by only one student.",
      },
      {
        heading: "Cancellations and no-shows",
        body: "Student cancellation closes 2 hours before the slot. Repeated no-shows may pause booking access for a period set by the sports office. Admin cancellations for maintenance, weather or campus events never count against you.",
      },
      {
        heading: "Conduct",
        body: "Follow staff instructions, respect the facilities and other players, and leave the turf at the end of your slot. Misconduct may lead to suspension by the sports office.",
      },
    ],
  },
  about: {
    title: "About Karpagam Campus Turf",
    subtitle: "Official KAHE sports facility app",
    sections: [
      {
        heading: "Karpagam Campus Turf",
        body: "The official booking app for the three campus turfs at Karpagam Academy of Higher Education. Book a slot, get a QR pass and play.",
      },
      {
        heading: "Free student bookings",
        body: "There is no payment, checkout or receipt anywhere in this app. Turf bookings are free for verified students.",
      },
      {
        heading: "Facilities",
        body: "Three floodlit campus turfs. Turf 1 and Turf 2 host box cricket and 5-a-side football. Turf 3 hosts 5-a-side football, 7-a-side football and handball. Six fixed hourly slots run every evening.",
      },
      {
        heading: "Version",
        body: "Version 1.0.0 · Managed by the KAHE Sports Office.",
      },
    ],
  },
};
