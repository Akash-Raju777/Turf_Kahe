/**
 * Onboarding copy and photo selection.
 *
 * The slide wording is fixed product copy — never reworded here.
 * Photos come from the supplied local imagery only (`src/ui/assets.ts`), so no
 * image is generated, downloaded or referenced by URL.
 */
import { ASSET_PHOTOS } from "@/src/ui/assets";
import type { ImageSourcePropType } from "react-native";

export type SlideContent = {
  id: string;
  headline: string;
  subtitle: string;
  cta: string;
  /** Skip is offered on the first two slides only. */
  showSkip: boolean;
};

export const SLIDES: SlideContent[] = [
  {
    id: "book",
    headline: "Book your turf in seconds",
    subtitle: "Pick a date and a session. Free for every Karpagam student.",
    cta: "Next",
    showSkip: true,
  },
  {
    id: "fair",
    headline: "One slot a day, fairly shared",
    subtitle: "Every student gets one booking a day, so everyone gets a turn to play.",
    cta: "Next",
    showSkip: true,
  },
  {
    id: "manage",
    headline: "Manage your bookings",
    subtitle: "Find your turf and slot details in My Bookings. Cancel confirmed bookings at any time.",
    cta: "Get Started",
    showSkip: false,
  },
];

/**
 * Photo keys used by the collage, in tile order. Any key that is not present in
 * the asset map renders as a plain green placeholder tile instead of an image.
 */
export const COLLAGE_KEYS = ["turf1-02", "turf-a", "turf-b", "turf-c", "turf1-01"] as const;

export function collagePhoto(key: string): ImageSourcePropType | null {
  return ASSET_PHOTOS[key] ?? null;
}
