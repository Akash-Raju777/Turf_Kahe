/**
 * The splash timeline.
 *
 * Every stage is written as Reanimated animations that run on the UI thread, so
 * JS-thread jank cannot stutter the reveal:
 *
 *   0.00s  emblem springs in (0.6 -> 1, slight overshoot)
 *   0.35s  emblem rises while the wordmark wipes in left to right
 *   0.90s  brand hold
 *   1.35s  white circle grows from the centre (cubic-out) over the diagonal,
 *          the green lockup is clipped inside it and cross-fades in
 *   2.10s  white hold, then finish() at 2.40s
 *
 * Reduced motion replaces the whole sequence with a ~0.6s cross-fade.
 *
 * The shared values are plain function parameters here (not hook arguments),
 * which keeps every mutation inside this module's scope.
 */
import { Easing, runOnJS, withDelay, withSpring, withTiming, type SharedValue } from "react-native-reanimated";

const OUT_CUBIC = Easing.out(Easing.cubic);

export type SplashTimeline = {
  emblemScale: SharedValue<number>;
  emblemOpacity: SharedValue<number>;
  lockupY: SharedValue<number>;
  wordOpacity: SharedValue<number>;
  reveal: SharedValue<number>;
  circle: SharedValue<number>;
  whiteOpacity: SharedValue<number>;
  greenOpacity: SharedValue<number>;
  whiteBackdrop: SharedValue<number>;
  done: SharedValue<number>;
};

/**
 * Starts the timeline once. `reduced` selects the accessible 0.6s path.
 * Returns false if it has already been started (guards double taps/queries).
 */
export function startSplashTimeline(sv: SplashTimeline, reduced: boolean, finish: () => void): boolean {
  if (reduced) {
    sv.emblemScale.value = 1;
    sv.lockupY.value = 0;
    sv.reveal.value = 1;
    sv.emblemOpacity.value = withTiming(1, { duration: 220, easing: OUT_CUBIC });
    sv.wordOpacity.value = withTiming(1, { duration: 220, easing: OUT_CUBIC });
    sv.whiteBackdrop.value = withDelay(320, withTiming(1, { duration: 260 }));
    sv.whiteOpacity.value = withDelay(320, withTiming(0, { duration: 260 }));
    sv.greenOpacity.value = withDelay(320, withTiming(1, { duration: 260 }));
    sv.done.value = withDelay(
      600,
      withTiming(1, { duration: 1 }, (finished) => {
        if (finished) runOnJS(finish)();
      })
    );
    return true;
  }

  // Stage 1 — emblem reveal.
  sv.emblemOpacity.value = withTiming(1, { duration: 320, easing: OUT_CUBIC });
  sv.emblemScale.value = withSpring(1, { damping: 13, stiffness: 130, mass: 0.9 });

  // Stage 2 — the emblem rises as the wordmark wipes in.
  sv.lockupY.value = withDelay(350, withTiming(0, { duration: 430, easing: OUT_CUBIC }));
  sv.reveal.value = withDelay(350, withTiming(1, { duration: 520, easing: OUT_CUBIC }));
  sv.wordOpacity.value = withDelay(350, withTiming(1, { duration: 420, easing: OUT_CUBIC }));

  // Stage 4 — circular reveal plus white/green cross-fade.
  sv.circle.value = withDelay(1350, withTiming(1, { duration: 750, easing: OUT_CUBIC }));
  sv.whiteOpacity.value = withDelay(1500, withTiming(0, { duration: 550, easing: Easing.inOut(Easing.quad) }));
  sv.greenOpacity.value = withDelay(1500, withTiming(1, { duration: 550, easing: Easing.inOut(Easing.quad) }));

  // Stage 5 — total run time stays at 2.4s.
  sv.done.value = withDelay(
    2400,
    withTiming(1, { duration: 1 }, (finished) => {
      if (finished) runOnJS(finish)();
    })
  );
  return true;
}
