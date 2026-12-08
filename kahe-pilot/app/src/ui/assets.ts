/**
 * Central mapping of supplied project imagery. Never generates images — every
 * photo here is an existing asset from /app/assets.
 */

import { ImageSourcePropType } from "react-native";

export const ASSET_PHOTOS: Record<string, ImageSourcePropType> = {
  "turf1-01": require("../../assets/turf1/01.webp"),
  "turf1-02": require("../../assets/turf1/02.webp"),
  "turf1-03": require("../../assets/turf1/03.webp"),
  "turf1-04": require("../../assets/turf1/04.webp"),
  "turf-b": require("../../assets/turf-b.jpg"),
  "turf-c": require("../../assets/turf-c.jpg"),
  "turf-a": require("../../assets/turf-a.jpg"),
};

const DEFAULT_PHOTO: Record<string, ImageSourcePropType> = {
  "turf-1": ASSET_PHOTOS["turf1-02"],
  "turf-2": ASSET_PHOTOS["turf1-02"],
  "turf-3": ASSET_PHOTOS["turf-c"],
};

const GALLERY: Record<string, ImageSourcePropType[]> = {
  "turf-1": [
    ASSET_PHOTOS["turf1-02"],
    ASSET_PHOTOS["turf1-01"],
    ASSET_PHOTOS["turf1-03"],
    ASSET_PHOTOS["turf1-04"],
  ],
  "turf-2": [
    ASSET_PHOTOS["turf1-02"],
    ASSET_PHOTOS["turf1-01"],
    ASSET_PHOTOS["turf1-03"],
    ASSET_PHOTOS["turf1-04"],
  ],
  "turf-3": [ASSET_PHOTOS["turf-c"]],
};

/** Admin-selectable cover photos (existing campus imagery only). */
export const PHOTO_OPTIONS: { key: string; label: string; source: ImageSourcePropType }[] = [
  { key: "turf1-02", label: "Turf 1 · Main", source: ASSET_PHOTOS["turf1-02"] },
  { key: "turf1-01", label: "Turf 1 · Wide", source: ASSET_PHOTOS["turf1-01"] },
  { key: "turf-b", label: "Turf 2", source: ASSET_PHOTOS["turf-b"] },
  { key: "turf-c", label: "Turf 3", source: ASSET_PHOTOS["turf-c"] },
];

export function getTurfPhoto(turf?: { id: string; photoUrl?: string } | null): ImageSourcePropType {
  if (!turf) return ASSET_PHOTOS["turf1-02"];
  const stored = turf.photoUrl;
  if (stored?.startsWith("asset:")) {
    const asset = ASSET_PHOTOS[stored.slice("asset:".length)];
    if (asset) return asset;
  }
  if (stored && /^(https?:|file:|content:|data:)/.test(stored)) return { uri: stored };
  return DEFAULT_PHOTO[turf.id] ?? ASSET_PHOTOS["turf1-02"];
}

export function getTurfGallery(turf?: { id: string; photoUrl?: string } | null): ImageSourcePropType[] {
  if (!turf) return [ASSET_PHOTOS["turf1-02"]];
  const cover = getTurfPhoto(turf);
  if (turf.photoUrl) return [cover];
  return GALLERY[turf.id] ?? [cover];
}
