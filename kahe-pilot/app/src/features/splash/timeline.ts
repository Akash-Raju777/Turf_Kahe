import {
  Easing,
  runOnJS,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";

/**
 * Launch sequence timings.
 *
 * The whole reveal is built on one slow "settle" curve (ease-out quint) so
 * nothing snaps or bounces: light blooms, the crest resolves, a hairline draws
 * outward from its centre, the wordmark and slogan rise, and finally a white
 * disc opens past the screen edge while the lockup crossfades white → green.
 *
 * Every phase overlaps the previous one slightly, so the eye reads a single
 * continuous movement instead of a chain of separate steps.
 */
const OUT_SETTLE = Easing.bezier(0.22, 1, 0.36, 1);
const INOUT_SINE = Easing.inOut(Easing.sin);
const INOUT_SOFT = Easing.bezier(0.45, 0, 0.55, 1);

export type SplashTimeline = {
  /** Soft radial bloom behind the lockup. */
  light: SharedValue<number>;
  /** Slow 0→1→0 breath layered on the bloom so it never sits still. */
  breathe: SharedValue<number>;
  /** Karpagam crest artwork. */
  crest: SharedValue<number>;
  /** Hairline rule drawn outward from the centre. */
  rule: SharedValue<number>;
  /** "KAHE TURF" wordmark. */
  wordmark: SharedValue<number>;
  /** Slogan line. */
  slogan: SharedValue<number>;
  /** Expanding white disc that hands the lockup over to green. */
  circle: SharedValue<number>;
  whiteOpacity: SharedValue<number>;
  greenOpacity: SharedValue<number>;
  done: SharedValue<number>;
};

/** Runs the launch sequence on the UI thread and routes at ~2.8s. */
export function startSplashTimeline(sv: SplashTimeline, reduced: boolean, finish: () => void): boolean {
  if (reduced) {
    sv.light.value = 1;
    sv.breathe.value = 0;
    sv.crest.value = 1;
    sv.rule.value = 1;
    sv.wordmark.value = 1;
    sv.slogan.value = 1;
    sv.circle.value = withDelay(260, withTiming(1, { duration: 1 }));
    sv.whiteOpacity.value = withDelay(260, withTiming(0, { duration: 1 }));
    sv.greenOpacity.value = withDelay(260, withTiming(1, { duration: 1 }));
    sv.done.value = withDelay(600, withTiming(1, { duration: 1 }, (finished) => {
      if (finished) runOnJS(finish)();
    }));
    return true;
  }

  // 0.00–0.80: a soft radial bloom opens behind the mark.
  sv.light.value = withTiming(1, { duration: 800, easing: OUT_SETTLE });

  // 0.00–∞: one very slow breath layered on the bloom (3.2s each way).
  sv.breathe.value = withRepeat(
    withSequence(
      withTiming(1, { duration: 3200, easing: INOUT_SINE }),
      withTiming(0, { duration: 3200, easing: INOUT_SINE })
    ),
    -1,
    false
  );

  // 0.08–0.80: the crest resolves in place — fade, tiny scale, no bounce.
  sv.crest.value = withDelay(80, withTiming(1, { duration: 720, easing: OUT_SETTLE }));

  // 0.52–1.08: the hairline draws outward from its centre.
  sv.rule.value = withDelay(520, withTiming(1, { duration: 560, easing: OUT_SETTLE }));

  // 0.68–1.30: the wordmark settles in with a restrained scale and rise.
  sv.wordmark.value = withDelay(680, withTiming(1, { duration: 620, easing: OUT_SETTLE }));

  // 0.96–1.52: the slogan follows, quieter than the wordmark.
  sv.slogan.value = withDelay(960, withTiming(1, { duration: 560, easing: OUT_SETTLE }));

  // 1.60–2.44: expand a white disc beyond the viewport diagonal.
  sv.circle.value = withDelay(1600, withTiming(1, { duration: 840, easing: OUT_SETTLE }));

  // 1.95–2.41: crossfade the white lockup to the green one inside the disc.
  sv.whiteOpacity.value = withDelay(1950, withTiming(0, { duration: 460, easing: INOUT_SOFT }));
  sv.greenOpacity.value = withDelay(1950, withTiming(1, { duration: 460, easing: INOUT_SOFT }));

  // 2.80: final hold on the green lockup, then route.
  sv.done.value = withDelay(2800, withTiming(1, { duration: 1 }, (finished) => {
    if (finished) runOnJS(finish)();
  }));
  return true;
}
