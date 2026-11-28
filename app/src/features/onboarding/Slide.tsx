/**
 * A single onboarding slide: headline + subtitle that fade and rise whenever
 * this slide becomes the active one, keyed off `active` so re-renders during a
 * swipe do not restart the entrance.
 */
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown, FadeOut } from "react-native-reanimated";
import { colors, spacing, typography } from "@/src/theme";
import type { SlideContent } from "./content";

export type SlideProps = {
  slide: SlideContent;
  /** True while this slide is the current page. */
  active: boolean;
  /** Width of one page — supplied by the list so paging lines up exactly. */
  pageWidth: number;
};

export function Slide({ slide, active, pageWidth }: SlideProps) {
  return (
    <View style={[styles.page, { width: pageWidth }]}>
      {active ? (
        <Animated.View
          entering={FadeInDown.duration(320).delay(60)}
          exiting={FadeOut.duration(140)}
          style={styles.copy}
        >
          <Text style={styles.headline} accessibilityRole="header">
            {slide.headline}
          </Text>
          <Text style={styles.subtitle}>{slide.subtitle}</Text>
        </Animated.View>
      ) : (
            <View style={styles.copy} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    paddingHorizontal: spacing.page,
    justifyContent: "flex-end",
    paddingBottom: spacing.lg,
  },
  copy: {
    gap: spacing.sm,
    minHeight: 132,
  },
  headline: {
    ...typography.display,
    color: colors.onPrimary,
    fontSize: 30,
    lineHeight: 36,
  },
  subtitle: {
    ...typography.bodyLg,
    color: "rgba(255,255,255,0.78)",
    fontSize: 16,
    lineHeight: 24,
  },
});
