import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import { INTRO_BRAND_FULL, INTRO_BRAND_IN, INTRO_BRAND_SETTLE_IN, INTRO_BRAND_SETTLE_OUT, smoothRamp } from "./film";

/** Where the header brand lockup sits, in window coordinates. */
export type BrandBox = { x: number; y: number; w: number; h: number };

/** How much larger the opening lockup is than the header lockup. */
const OPEN_SCALE = 1.6;

export type IntroScenesProps = {
  clock: SharedValue<number>;
  /** Window box of the header brand lockup: where the brand lands. */
  brand: BrandBox;
  screenWidth: number;
  screenHeight: number;
  /** The brand lockup itself, the same view the header uses. */
  children: React.ReactNode;
};

/**
 * The opening of the cold start:
 *
 *   1. The brand lockup arrives alone in the middle of the green page, at 1.6x.
 *   2. It glides up and shrinks into the header corner, and the header fades in
 *      under it — so the opening frame becomes the page, with no cut.
 *
 * It is one view at one place: the overlay is the header brand, scaled up and
 * moved. Nothing is swapped for a different picture, so the two can never drift.
 */
export function IntroScenes({ clock, brand, screenWidth, screenHeight, children }: IntroScenesProps) {
  const style = useAnimatedStyle(() => {
    const t = clock.value;
    // Use smoother easing for the entrance
    const enter = smoothRamp(t, INTRO_BRAND_IN, INTRO_BRAND_FULL);
    // Use smoother easing for the settle movement too
    const settle = smoothRamp(t, INTRO_BRAND_SETTLE_IN, INTRO_BRAND_SETTLE_OUT);
    // The header brand is in place, so the enlarged copy can go.
    const handover = smoothRamp(t, INTRO_BRAND_SETTLE_OUT - 50, INTRO_BRAND_SETTLE_OUT + 80);

    const scale = OPEN_SCALE - (OPEN_SCALE - 1) * settle;
    const toCentreX = screenWidth / 2 - (brand.x + brand.w / 2);
    const toCentreY = screenHeight / 2 - (brand.y + brand.h / 2);

    // Ensure we start at 0 opacity to prevent flash
    const finalOpacity = t < INTRO_BRAND_IN ? 0 : enter * (1 - handover);

    return {
      opacity: finalOpacity,
      transform: [
        { translateX: toCentreX * (1 - settle) },
        { translateY: toCentreY * (1 - settle) + (1 - enter) * 6 },
        { scale },
      ],
    };
  });

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View
        style={[
          styles.box,
          { left: brand.x, top: brand.y, width: brand.w, height: brand.h },
          style,
        ]}
      >
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The box is the header lockup's own box. Scaling about its centre and moving
  // its centre to the middle of the page gives the opening frame exactly.
  box: { position: "absolute", justifyContent: "center" },
});
