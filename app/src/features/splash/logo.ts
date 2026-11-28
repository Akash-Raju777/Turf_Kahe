/**
 * Official KAHE lockup geometry.
 *
 * The supplied logos are a single transparent PNG each (white and green), so the
 * emblem and the wordmark are separated by cropping the image inside a clipped
 * container instead of shipping two extra files. The fractions below were read
 * from the real 560 x 325 assets:
 *
 *   rows 0    .. 182 -> sun emblem
 *   rows 183  .. 207 -> optical gap
 *   rows 208  .. 311 -> KARPAGAM + Academy of Higher Education
 *
 * Nothing is regenerated or redrawn: both bands are the official artwork at its
 * true aspect ratio.
 */
import type { ImageSourcePropType } from "react-native";

/** height / width of the supplied logos (325 / 560). */
export const LOGO_ASPECT = 325 / 560;

/** Emblem band: top of the image down to 56.5% of its height. */
export const EMBLEM_END = 0.565;

/** Wordmark band: 64% down to 96% of the image height. */
export const WORD_START = 0.64;
export const WORD_END = 0.96;

export const logoWhite: ImageSourcePropType = require("../../../assets/logo-white.png");
export const logoGreen: ImageSourcePropType = require("../../../assets/logo-green.png");
