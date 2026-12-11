/**
 * Beats of the launch film, in ms. The film runs inside the Get Started page, on
 * one linear clock, so every layer (brand, drop, ball, pitch, copy) reads the
 * same time and nothing can fade out between screens.
 *
 * REFINED TIMING — smoother, more premium feel:
 *
 *   0      the green page is up; only the header slot is empty
 *   40     the brand lockup — KAHE mark, "KAHE TURF", "Karpagam Academy" —
 *          arrives alone in the middle of the page, at 1.6x with gentle ease-out
 *   460    the lockup is fully there and holds briefly
 *   900    the lockup glides up and shrinks into the header corner with spring physics
 *          while the campus pill arrives under it, so the opening frame becomes the page
 *   1460   the lockup is the header brand; the page is complete
 *   2100   the ball appears above the centre spot and the fall begins, slowly at
 *          first, then fast. The brand has settled, so nothing crosses it.
 *   2960   impact: the white spreads into the big football, the tail pulls back
 *          in, the seams fade in, the grass line draws out, a pool of light
 *          soaks into the ground, two hairline ripples leave the point
 *   2960   three bounces follow, each much lower than the last
 *   3100   the pitch rises out of the ball's landing point
 *   3800   the big ball shrinks to the size of the ball on the pitch
 *   4050   the ball on the pitch fades in at the exact same point and size, so
 *          the ball never fades out and never jumps
 *   4100   the copy rises: eyebrow, headline, subtitle, stats, button, footer
 *   5200   the film ends; the page is complete
 */
export const LAUNCH_END = 5200;

/** Scene 1 — the brand lockup alone, which then becomes the header brand. */
export const INTRO_BRAND_IN = 40;
export const INTRO_BRAND_FULL = 460;
export const INTRO_BRAND_SETTLE_IN = 900;
export const INTRO_BRAND_SETTLE_OUT = 1460;

/** Scene 2 — the ball drop, on the centre spot of the pitch. */
export const LAUNCH_APPEAR = 2100;
export const LAUNCH_FALL = 2300;
export const LAUNCH_LAND = 2960;
export const LAUNCH_BOUNCE_1_END = 3380;
export const LAUNCH_BOUNCE_2_END = 3700;
export const LAUNCH_BOUNCE_3_END = 3860;

/** The pitch rises out of the landing point, behind the ball. */
export const LAUNCH_PITCH_IN = 3100;
export const LAUNCH_PITCH_FULL = 3700;

/** The big ball becomes the small resting ball of the pitch. */
export const LAUNCH_SHRINK_START = 3800;
export const LAUNCH_SHRINK_END = 4160;
export const LAUNCH_SWAP_START = 4050;
export const LAUNCH_SWAP_END = 4300;

let played = false;

/** True only for the first Get Started screen of this run of the app. */
export function takeColdLaunch(): boolean {
  if (played) return false;
  played = true;
  return true;
}

/** 0 → 1 between `from` and `to`, with a soft start and end (smoothstep). */
export function ramp(t: number, from: number, to: number): number {
  "worklet";
  const p = (t - from) / (to - from);
  const x = p < 0 ? 0 : p > 1 ? 1 : p;
  return x * x * (3 - 2 * x);
}

/** 0 → 1 with extra smooth easing (smootherstep) for premium entrances. */
export function smoothRamp(t: number, from: number, to: number): number {
  "worklet";
  const p = (t - from) / (to - from);
  const x = p < 0 ? 0 : p > 1 ? 1 : p;
  return x * x * x * (x * (x * 6 - 15) + 10);
}

export function easeOutCubic(x: number): number {
  "worklet";
  const c = 1 - x;
  return 1 - c * c * c;
}

/**
 * Height of the ball above its rest point, in px. One function for the fall and
 * every bounce, so the path has no breaks: a p² fall, then parabolas that lose
 * about 65% of their height each hop.
 */
export function heightAt(t: number, dropHeight: number, b1: number, b2: number, b3: number): number {
  "worklet";
  if (t < LAUNCH_FALL) return dropHeight;

  if (t < LAUNCH_LAND) {
    const p = (t - LAUNCH_FALL) / (LAUNCH_LAND - LAUNCH_FALL);
    return dropHeight * (1 - p * p);
  }

  if (t < LAUNCH_BOUNCE_1_END) {
    const p = (t - LAUNCH_LAND) / (LAUNCH_BOUNCE_1_END - LAUNCH_LAND);
    return 4 * b1 * p * (1 - p);
  }

  if (t < LAUNCH_BOUNCE_2_END) {
    const p = (t - LAUNCH_BOUNCE_1_END) / (LAUNCH_BOUNCE_2_END - LAUNCH_BOUNCE_1_END);
    return 4 * b2 * p * (1 - p);
  }

  if (t < LAUNCH_BOUNCE_3_END) {
    const p = (t - LAUNCH_BOUNCE_2_END) / (LAUNCH_BOUNCE_3_END - LAUNCH_BOUNCE_2_END);
    return 4 * b3 * p * (1 - p);
  }

  return 0;
}
