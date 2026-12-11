import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { useBackendHealth } from "@/src/hooks/useBackendHealth";
import { FloatingParticles } from "@/src/ui/FloatingParticles";
import {
  BackHandler,
  Image,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient as SvgLinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { INFO_DOCS } from "@/src/content";
import { InfoSheet, PressableScale, useReducedMotion } from "@/src/ui";
import { useSession } from "@/src/auth/session";
import { LaunchFilm, type LaunchTarget } from "@/src/features/splash/LaunchFilm";
import { IntroScenes } from "@/src/features/splash/IntroScenes";
import {
  INTRO_BRAND_SETTLE_OUT,
  LAUNCH_END,
  LAUNCH_PITCH_FULL,
  LAUNCH_PITCH_IN,
  LAUNCH_SWAP_END,
  LAUNCH_SWAP_START,
  ramp,
  takeColdLaunch,
} from "@/src/features/splash/film";
import { colors, layout, motion, radius, shadows, spacing, typography } from "@/src/theme";

/**
 * Get Started — the single welcome screen.
 *
 * The mark is an aerial view of a campus turf: mown stripes, white markings and
 * a soft edge light. One ball rests on the centre spot, still. Layers: green
 * gradient, white top sheen, glow core and deep vignette, the pitch, the ball,
 * then copy, stat strip, action and footer.
 *
 * Motion is limited to the button sheen and the status dot. The ball never
 * moves, and nothing else does either: the green, the light and the pitch are
 * still, so the eye rests on the brand and the one action.
 */

const SHEEN_SECONDS = 5400;

/** Side of the logo tile in the header. The opening tile lands on it. */
const HEADER_TILE = 40;

const STATS: { value: string; label: string }[] = [
  { value: "3", label: "Campus turfs" },
  { value: "1 hr", label: "Fixed slots" },
  { value: "Free", label: "No booking fee" },
];

/* -------------------------------------------------------------------------- */
/* Background layers                                                          */
/* -------------------------------------------------------------------------- */

/**
 * Light, in one hue only: a white core behind the mark and a deep-green
 * vignette at the edges. No second green, so nothing reads as discoloured.
 */
function GlowField() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id="glow-core" cx="50%" cy="40%" r="46%">
            <Stop offset="0" stopColor={colors.onPrimary} stopOpacity={0.13} />
            <Stop offset="0.55" stopColor={colors.onPrimary} stopOpacity={0.045} />
            <Stop offset="1" stopColor={colors.onPrimary} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="glow-vignette" cx="50%" cy="46%" r="74%">
            <Stop offset="0.5" stopColor={colors.primaryDeep} stopOpacity={0} />
            <Stop offset="1" stopColor={colors.primaryDeep} stopOpacity={0.62} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#glow-vignette)" />
        <Circle cx="50%" cy="40%" r="42%" fill="url(#glow-core)" />
      </Svg>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Turf pitch                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * Aerial turf: mown stripes, touchlines, halfway line, centre circle, penalty
 * and goal areas, spots and corner arcs. All strokes are hairline and low
 * contrast, so the pitch reads as a surface and not as a diagram.
 */
function PitchMark({ width, height }: { width: number; height: number }) {
  const line = colors.onPrimary;
  const stripes = Array.from({ length: 8 }, (_, index) => index);

  return (
    <View
      style={{
        width,
        height,
        borderRadius: radius.lg,
        backgroundColor: colors.primary,
        ...shadows.lg,
      }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 120 84">
        <Defs>
          <SvgLinearGradient id="turf-face" x1="0" y1="0" x2="0.7" y2="1">
            <Stop offset="0" stopColor={colors.primaryHover} />
            <Stop offset="1" stopColor={colors.primary} />
          </SvgLinearGradient>
          <SvgLinearGradient id="turf-light" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.onPrimary} stopOpacity={0.1} />
            <Stop offset="0.55" stopColor={colors.onPrimary} stopOpacity={0} />
          </SvgLinearGradient>
        </Defs>

        <Rect x="0" y="0" width="120" height="84" rx="7" fill="url(#turf-face)" />

        {/* Mown stripes. */}
        {stripes.map((index) =>
          index % 2 === 0 ? (
            <Rect
              key={index}
              x={index * 15}
              y={0}
              width={15}
              height={84}
              fill={colors.onPrimary}
              fillOpacity={0.035}
            />
          ) : null
        )}

        <Rect x="0" y="0" width="120" height="84" rx="7" fill="url(#turf-light)" />

        {/* Markings. */}
        <Rect
          x="5"
          y="5"
          width="110"
          height="74"
          rx="1.6"
          fill="none"
          stroke={line}
          strokeOpacity={0.5}
          strokeWidth={0.7}
        />
        <Line x1="60" y1="5" x2="60" y2="79" stroke={line} strokeOpacity={0.5} strokeWidth={0.7} />
        <Circle cx="60" cy="42" r="10.5" fill="none" stroke={line} strokeOpacity={0.5} strokeWidth={0.7} />
        <Circle cx="60" cy="42" r="0.8" fill={line} fillOpacity={0.55} />

        <Rect x="5" y="20" width="17" height="44" fill="none" stroke={line} strokeOpacity={0.42} strokeWidth={0.7} />
        <Rect x="98" y="20" width="17" height="44" fill="none" stroke={line} strokeOpacity={0.42} strokeWidth={0.7} />
        <Rect x="5" y="31" width="7" height="22" fill="none" stroke={line} strokeOpacity={0.42} strokeWidth={0.7} />
        <Rect x="108" y="31" width="7" height="22" fill="none" stroke={line} strokeOpacity={0.42} strokeWidth={0.7} />

        <Circle cx="16" cy="42" r="0.7" fill={line} fillOpacity={0.5} />
        <Circle cx="104" cy="42" r="0.7" fill={line} fillOpacity={0.5} />

        <Path d="M5 11 A6 6 0 0 1 11 5" fill="none" stroke={line} strokeOpacity={0.35} strokeWidth={0.7} />
        <Path d="M109 5 A6 6 0 0 1 115 11" fill="none" stroke={line} strokeOpacity={0.35} strokeWidth={0.7} />
        <Path d="M5 73 A6 6 0 0 0 11 79" fill="none" stroke={line} strokeOpacity={0.35} strokeWidth={0.7} />
        <Path d="M109 79 A6 6 0 0 0 115 73" fill="none" stroke={line} strokeOpacity={0.35} strokeWidth={0.7} />
      </Svg>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Ball                                                                       */
/* -------------------------------------------------------------------------- */

/**
 * One ball, at rest on the centre spot of the pitch. It does not roll, bounce
 * or spin: the page is a still photograph, and the ball is part of it.
 */
function BallOnPitch({ width, height }: { width: number; height: number }) {
  const ball = Math.max(16, Math.min(Math.round(width * 0.075), 26));
  const cx = width / 2;
  const cy = height / 2;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* A short shadow under the ball, so it sits on the grass. */}
      <View
        style={{
          position: "absolute",
          left: cx - ball * 0.62,
          top: cy + ball * 0.2,
          width: ball * 1.24,
          height: ball * 0.34,
          borderRadius: ball,
          backgroundColor: colors.primaryDeep,
          opacity: 0.26,
        }}
      />

      <View style={{ position: "absolute", left: cx - ball / 2, top: cy - ball / 2, width: ball, height: ball }}>
        <Svg width={ball} height={ball} viewBox="0 0 40 40">
          <Defs>
            <RadialGradient id="roll-ball" cx="34%" cy="28%" r="80%">
              <Stop offset="0" stopColor={colors.onPrimary} />
              <Stop offset="0.7" stopColor={colors.surface} />
              <Stop offset="1" stopColor={colors.surfaceContainerHigh} />
            </RadialGradient>
          </Defs>
          <Circle
            cx="20"
            cy="20"
            r="19.4"
            fill="url(#roll-ball)"
            stroke={colors.surfaceContainerHigh}
            strokeWidth="1"
          />
          <Path d="M8 7 Q 26 20 8 33" stroke={colors.primaryDeep} strokeOpacity={0.16} strokeWidth={1.5} fill="none" />
          <Path d="M32 7 Q 14 20 32 33" stroke={colors.primaryDeep} strokeOpacity={0.16} strokeWidth={1.5} fill="none" />
        </Svg>
      </View>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Brand lockup                                                               */
/* -------------------------------------------------------------------------- */

/**
 * The KAHE mark with "KAHE TURF" over "Karpagam Academy of Higher Education".
 * One component for the header and for the opening, so the opening is literally
 * the header brand, larger; it cannot drift from the header.
 */
function BrandLockup({ onWidth }: { onWidth?: (width: number) => void }) {
  return (
    <View
      style={styles.brandRow}
      onLayout={onWidth ? (event) => onWidth(event.nativeEvent.layout.width) : undefined}
    >
      <View style={styles.logoTile}>
        <Image
          source={require("../../assets/kahe-logo.png")}
          resizeMode="contain"
          style={styles.logoMark}
          accessible
          accessibilityLabel="KAHE Turf"
        />
      </View>
      <View style={styles.lockup}>
        <Text style={styles.wordmark} numberOfLines={1}>
          KAHE TURF
        </Text>
        <Text style={styles.wordmarkSub} numberOfLines={2}>
          Karpagam Academy of Higher Education
        </Text>
      </View>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Small parts                                                                */
/* -------------------------------------------------------------------------- */

/**
 * Page content that rises into place when the launch clock reaches its beat.
 * One shared clock drives the film and the page, so the two can never drift.
 * Uses smootherstep easing for premium, buttery-smooth animation.
 */
function Rise({
  clock,
  from,
  to,
  distance = 10,
  style,
  children,
}: {
  clock: SharedValue<number>;
  from: number;
  to: number;
  distance?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const animated = useAnimatedStyle(() => {
    const t = clock.value;
    const p = (t - from) / (to - from);
    const x = p < 0 ? 0 : p > 1 ? 1 : p;
    // Smootherstep for extra premium feel
    const e = x * x * x * (x * (x * 6 - 15) + 10);
    return { opacity: e, transform: [{ translateY: (1 - e) * distance }] };
  });

  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

/** CTA button with pulsing glow and premium interactions. */
function CTAButton({
  reduced,
  onPress,
  pageReady,
}: {
  reduced: boolean;
  onPress: () => void;
  pageReady: boolean;
}) {
  const glow = useSharedValue(0);

  useEffect(() => {
    if (!pageReady || reduced) {
      glow.value = 0;
      return;
    }
    glow.value = withDelay(
      800,
      withRepeat(
        withTiming(1, { duration: 2800, easing: Easing.bezier(0.37, 0, 0.63, 1) }),
        -1,
        true
      )
    );
    return () => cancelAnimation(glow);
  }, [pageReady, reduced, glow]);

  const glowStyle = useAnimatedStyle(() => {
    'worklet';
    const g = glow.value;
    const smoothGlow = g * g * (3 - 2 * g);
    return {
      opacity: smoothGlow * 0.15,
      transform: [{ scale: 1 + smoothGlow * 0.08 }],
    };
  });

  return (
    <View>
      {/* Animated glow ring */}
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            left: -4,
            right: -4,
            top: -4,
            bottom: -4,
            borderRadius: radius.full,
            backgroundColor: colors.primary,
          },
          glowStyle,
        ]}
      />
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel="Get Started"
        accessibilityHint="Opens the sign in screen"
        onPress={onPress}
        scaleTo={motion.landingPressScale}
        style={{ ...styles.cta, ...shadows.lg }}
      >
        <ButtonSheen active={!reduced && pageReady} />
        <View style={styles.ctaInner}>
          <Text style={styles.ctaText}>Get Started</Text>
          <View style={styles.ctaArrow}>
            <Ionicons name="arrow-forward" size={15} color={colors.onPrimary} />
          </View>
        </View>
      </PressableScale>
    </View>
  );
}

/** A pale band that crosses the button on a slow loop with premium easing. */
function ButtonSheen({ active }: { active: boolean }) {
  const sweep = useSharedValue(0);

  useEffect(() => {
    if (!active) {
      sweep.value = 0;
      return;
    }
    sweep.value = withDelay(
      1600,
      withRepeat(
        withTiming(1, { duration: SHEEN_SECONDS, easing: Easing.bezier(0.4, 0, 0.2, 1) }),
        -1,
        false
      )
    );
    return () => cancelAnimation(sweep);
  }, [active, sweep]);

  const style = useAnimatedStyle(() => {
    'worklet';
    const s = sweep.value;
    // Smoother opacity curve with extended tail
    const opacity = s <= 0 || s >= 1 ? 0 : Math.sin(Math.PI * Math.pow(s, 0.9)) * 0.38;
    return {
      opacity,
      transform: [{ translateX: -100 + s * 480 }, { rotate: "18deg" }],
    };
  });

  if (!active) return null;

  return (
    <Animated.View pointerEvents="none" style={[styles.sheen, style]}>
      <LinearGradient
        colors={[
          colors.primaryDeep,
          colors.primary,
          colors.onPrimary,
          colors.primary,
          colors.primaryDeep,
        ]}
        locations={[0, 0.3, 0.5, 0.7, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{ flex: 1, opacity: 0.2 }}
      />
    </Animated.View>
  );
}

/** Header band with smooth fade and slide entrance. */
function HeaderBand({
  clock,
  headerTop,
  reduced,
  backendHealthy,
  onWidthMeasure,
}: {
  clock: SharedValue<number>;
  headerTop: number;
  reduced: boolean;
  backendHealthy: boolean;
  onWidthMeasure: (width: number) => void;
}) {
  const headerStyle = useAnimatedStyle(() => {
    const t = clock.value;
    const p = (t - (INTRO_BRAND_SETTLE_OUT - 100)) / 180;
    const x = p < 0 ? 0 : p > 1 ? 1 : p;
    const e = x * x * x * (x * (x * 6 - 15) + 10);
    return {
      opacity: e,
      transform: [{ translateY: (1 - e) * -4 }],
    };
  });

  const pillStyle = useAnimatedStyle(() => {
    const t = clock.value;
    const p = (t - (INTRO_BRAND_SETTLE_OUT + 40)) / 200;
    const x = p < 0 ? 0 : p > 1 ? 1 : p;
    const e = x * x * x * (x * (x * 6 - 15) + 10);
    return {
      opacity: e,
      transform: [{ translateY: (1 - e) * 3 }, { scale: 0.95 + e * 0.05 }],
    };
  });

  return (
    <Animated.View style={headerStyle}>
      <View style={[styles.header, { paddingTop: headerTop }]}>
        <View style={styles.headerRow}>
          <BrandLockup onWidth={onWidthMeasure} />
          <Animated.View style={pillStyle}>
            <View style={styles.statusPill}>
              <StatusDot active={backendHealthy} />
              <Text style={styles.statusText}>KAHE CAMPUS</Text>
            </View>
          </Animated.View>
        </View>
      </View>
    </Animated.View>
  );
}

/** Individual stat cell with staggered micro-animation and subtle glow. */
function StatCell({
  clock,
  value,
  label,
  showDivider,
  delay,
}: {
  clock: SharedValue<number>;
  value: string;
  label: string;
  showDivider: boolean;
  delay: number;
}) {
  const glow = useSharedValue(0);

  useEffect(() => {
    // Start glow animation after entrance
    const timer = setTimeout(() => {
      glow.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 2000, easing: Easing.bezier(0.37, 0, 0.63, 1) }),
          withTiming(0, { duration: 2000, easing: Easing.bezier(0.37, 0, 0.63, 1) })
        ),
        -1,
        false
      );
    }, 4360 + delay + 300);
    return () => {
      clearTimeout(timer);
      cancelAnimation(glow);
    };
  }, [delay, glow]);

  const style = useAnimatedStyle(() => {
    const t = clock.value;
    const p = (t - (4360 + delay)) / 240;
    const x = p < 0 ? 0 : p > 1 ? 1 : p;
    const e = x * x * (3 - 2 * x);
    return {
      opacity: e,
      transform: [{ translateY: (1 - e) * 8 }, { scale: 0.92 + e * 0.08 }],
    };
  });

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glow.value * 0.08,
  }));

  return (
    <Animated.View style={[styles.statCell, showDivider && styles.statDivider, style]}>
      {/* Subtle glow overlay */}
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: colors.onPrimary,
            borderRadius: radius.sm,
          },
          glowStyle,
        ]}
      />
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel} numberOfLines={1}>
        {label}
      </Text>
    </Animated.View>
  );
}

/** The status dot: a slow, smooth breath with premium easing. */
function StatusDot({ active }: { active: boolean }) {
  const breath = useSharedValue(0);

  useEffect(() => {
    if (!active) {
      breath.value = 0;
      return;
    }
    breath.value = withRepeat(
      withTiming(1, { duration: 2200, easing: Easing.bezier(0.37, 0, 0.63, 1) }),
      -1,
      true
    );
    return () => cancelAnimation(breath);
  }, [active, breath]);

  const style = useAnimatedStyle(() => {
    'worklet';
    // Smoother breath curve
    const b = breath.value;
    const smoothBreath = b * b * (3 - 2 * b);
    return {
      opacity: 0.5 + smoothBreath * 0.5,
      transform: [{ scale: 1 + smoothBreath * 0.14 }],
    };
  });

  return <Animated.View style={[styles.statusDot, style]} />;
}

/* -------------------------------------------------------------------------- */
/* Screen                                                                     */
/* -------------------------------------------------------------------------- */

export default function Splash() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { state } = useSession();
  const { width, height } = useWindowDimensions();
  const [doc, setDoc] = useState<keyof typeof INFO_DOCS | null>(null);
  const [stageHeight, setStageHeight] = useState(0);

  // The launch film runs once per app run, inside this page. On a later visit
  // (after logout, for example) the page is simply complete from the start.
  const [launching] = useState(() => takeColdLaunch());
  // Start the clock ready to begin animation
  const clock = useSharedValue(launching && !reduced ? 0 : LAUNCH_END);
  const [pitchBox, setPitchBox] = useState<LaunchTarget | null>(null);
  // Width of the header lockup, measured once. The opening brand is the same
  // view scaled up, so this width makes it land exactly on the header.
  const [brandWidth, setBrandWidth] = useState(0);
  // Nothing is tappable until the film has finished, so an invisible button can
  // never be pressed while the page is still arriving.
  const [pageReady, setPageReady] = useState(!launching);
  const pitchRef = useRef<ComponentRef<typeof View> | null>(null);
  const filmStarted = useRef(false);

  // The pitch is measured against the real stage box, so it always fits.
  const estimated = Math.max(160, Math.min(width * 0.82, height * 0.22, 320));
  const availableWidth = stageHeight > 0 ? stageHeight / 0.66 : estimated;
  const pitchWidth = Math.round(Math.max(210, Math.min(width * 0.9, availableWidth, 336)));
  const pitchHeight = Math.round(pitchWidth * 0.66);

  const heroBall = Math.round(Math.min(118, Math.max(88, width * 0.26)));
  const pitchBall = Math.max(16, Math.min(26, Math.round(pitchWidth * 0.075)));

  // The pitch hands its exact window box to the film, so the ball lands where
  // the ball of the pitch starts and the pitch can grow out of that point.
  const measurePitch = useCallback(() => {
    if (filmStarted.current) return;
    pitchRef.current?.measureInWindow((x, y, w, h) => {
      if (w > 0 && h > 0) setPitchBox({ x, y, w, h });
    });
  }, []);

  useEffect(() => {
    if (!launching || reduced || !pitchBox || filmStarted.current) return;
    // One short beat, so a second layout pass cannot move the pitch under the ball.
    const timer = setTimeout(() => {
      filmStarted.current = true;
      // Start from 0 for smooth animation
      clock.value = 0;
      clock.value = withTiming(LAUNCH_END, { duration: LAUNCH_END, easing: Easing.linear });
    }, 80);
    return () => clearTimeout(timer);
  }, [clock, launching, pitchBox, reduced]);

  // Safety: if the pitch cannot be measured on a device, the page must still
  // arrive. One retry, then the page is simply shown complete.
  useEffect(() => {
    if (!launching || reduced) return;
    const retry = setTimeout(() => {
      if (!filmStarted.current) measurePitch();
    }, 100);
    const guard = setTimeout(() => {
      if (!filmStarted.current) {
        filmStarted.current = true;
        clock.value = 0;
        clock.value = LAUNCH_END;
      }
    }, 1200);
    return () => {
      clearTimeout(retry);
      clearTimeout(guard);
    };
  }, [clock, launching, measurePitch, reduced]);

  // The pitch grows out of the point where the ball landed with gentle spring-like ease.
  // Shimmer effect for pitch after it settles
  const shimmer = useSharedValue(0);

  useEffect(() => {
    if (!pageReady || reduced) return;
    // Start shimmer after pitch is fully visible
    const timer = setTimeout(() => {
      shimmer.value = withTiming(1, { duration: 1400, easing: Easing.bezier(0.4, 0, 0.2, 1) });
    }, 500);
    return () => clearTimeout(timer);
  }, [pageReady, reduced, shimmer]);

  const shimmerStyle = useAnimatedStyle(() => {
    const s = shimmer.value;
    return {
      opacity: s <= 0 || s >= 1 ? 0 : Math.sin(Math.PI * s) * 0.15,
      transform: [{ translateX: -120 + s * (pitchWidth + 120) }, { rotate: "14deg" }],
    };
  });

  const pitchStyle = useAnimatedStyle(() => {
    const t = clock.value;
    const p = (t - LAUNCH_PITCH_IN) / (LAUNCH_PITCH_FULL - LAUNCH_PITCH_IN);
    const x = p < 0 ? 0 : p > 1 ? 1 : p;
    // Smootherstep with slight overshoot for organic feel
    const base = x * x * x * (x * (x * 6 - 15) + 10);
    const overshoot = x > 0.95 ? Math.sin((x - 0.95) * 20) * 0.015 * (1 - x) : 0;
    const e = Math.min(1, base + overshoot);
    return {
      opacity: Math.min(1, e * 1.4),
      transform: [{ translateY: (1 - e) * 18 }, { scale: 0.96 + e * 0.04 }],
    };
  });

  // The rolling ball of the pitch fades in exactly where the big ball stopped.
  const pitchBallStyle = useAnimatedStyle(() => {
    'worklet';
    const swap = ramp(clock.value, LAUNCH_SWAP_START, LAUNCH_SWAP_END);
    // Apply smoothstep to match hero ball fade-out perfectly
    const smoothSwap = swap * swap * (3 - 2 * swap);
    return {
      opacity: smoothSwap,
    };
  });

  const headerTop = insets.top + spacing.sm;
  const { healthy: backendHealthy } = useBackendHealth(30000);

  // Welcome is the root of the app: back exits.
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        BackHandler.exitApp();
        return true;
      });
      return () => subscription.remove();
    }, [])
  );

  // A signed-in user never sees the welcome screen.
  useEffect(() => {
    if (state.status !== "authenticated") return;
    const user = state.session.user;
    const target =
      user.role === "admin"
        ? "/(admin)"
        : user.emailVerified === false
          ? "/(auth)/verify-email"
          : "/(tabs)";
    const timer = setTimeout(() => router.replace(target), 300);
    return () => clearTimeout(timer);
  }, [router, state]);

  useEffect(() => {
    if (pageReady) return;
    const timer = setTimeout(() => setPageReady(true), LAUNCH_END);
    return () => clearTimeout(timer);
  }, [pageReady]);

  const getStarted = () => {
    if (!pageReady) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    // Use replace with a custom transition for seamless flow
    router.push({
      pathname: "/(auth)/login",
      params: { transition: "fade" },
    });
  };

  const openDoc = (key: keyof typeof INFO_DOCS) => {
    if (!pageReady) return;
    setDoc(key);
  };

  return (
    <View style={styles.root}>
      {/* White clock and battery on the green, so the system bar never clashes. */}
      <StatusBar barStyle="light-content" />

      {/* One hue ramp: deep at both ends, lifted behind the mark. */}
      <LinearGradient
        colors={[
          colors.primaryDeep,
          colors.primaryDark,
          colors.primary,
          colors.primaryDark,
          colors.primaryDeep,
        ]}
        locations={[0, 0.34, 0.56, 0.8, 1]}
        style={[StyleSheet.absoluteFill, { paddingTop: insets.top }]}
        pointerEvents="none"
      />
      
      {/* Safe area overlay for status bar */}
      <View 
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: insets.top,
          backgroundColor: colors.primaryDeep,
        }}
        pointerEvents="none"
      />

      {/* A faint white sheen from the top edge. */}
      <LinearGradient
        colors={[colors.onPrimaryFaint, colors.shimmerClear]}
        style={styles.topSheen}
        pointerEvents="none"
      />

      <GlowField />

      {/* Deepens the base so the copy and footer hold white. */}
      <LinearGradient
        colors={[colors.gradientTop, colors.primaryDeep]}
        style={styles.baseScrim}
        pointerEvents="none"
      />

      {/* ---- Header ---------------------------------------------------
          A real header band, clear of the body: its own fill, one hairline
          under it and a soft drop, so the page below reads as a separate
          sheet. The brand sits at the left, the campus tag at the right.
          It fades in under the opening lockup, so the brand that opened the
          page becomes the brand of the page, and then the ball falls. */}
      <HeaderBand clock={clock} headerTop={headerTop} reduced={reduced} backendHealthy={backendHealthy} onWidthMeasure={setBrandWidth} />

      <View
        style={[
          styles.content,
          { paddingTop: headerTop + 44 + spacing.sm, paddingBottom: insets.bottom + spacing.xl },
        ]}
      >
        {/* ---- Turf mark ------------------------------------------------ */}
        <View
          style={styles.stage}
          onLayout={(event) => setStageHeight(event.nativeEvent.layout.height)}
        >
          {/* Floating particles for ambient animation */}
          {pageReady && !reduced && (
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
              <FloatingParticles count={8} />
            </View>
          )}
          
          {/* The wrapper keeps the true layout box; the pitch grows inside it. */}
          <View ref={pitchRef} onLayout={measurePitch} style={{ width: pitchWidth, height: pitchHeight }}>
            <Animated.View style={[StyleSheet.absoluteFill, pitchStyle]}>
              <View style={{ width: pitchWidth, height: pitchHeight }}>
                <PitchMark width={pitchWidth} height={pitchHeight} />
                
                {/* Shimmer overlay that sweeps across the pitch */}
                <Animated.View
                  pointerEvents="none"
                  style={[
                    {
                      position: "absolute",
                      top: -pitchHeight,
                      left: 0,
                      width: 100,
                      height: pitchHeight * 3,
                    },
                    shimmerStyle,
                  ]}
                >
                  <LinearGradient
                    colors={[colors.shimmerClear, colors.onPrimary, colors.shimmerClear]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={{ flex: 1 }}
                  />
                </Animated.View>

                {/* Subtle ambient glow around the pitch */}
                <Animated.View
                  pointerEvents="none"
                  style={[
                    {
                      position: "absolute",
                      top: -4,
                      left: -4,
                      right: -4,
                      bottom: -4,
                      borderRadius: radius.xxl,
                      backgroundColor: colors.onPrimary,
                      opacity: 0.04,
                    },
                  ]}
                />
                
                {/* Rim light along the top edge, so the pitch has a surface. */}
                <View
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    top: 0,
                    left: radius.lg,
                    right: radius.lg,
                    height: 1,
                    backgroundColor: colors.onPrimary,
                    opacity: 0.16,
                  }}
                />

                <Animated.View style={[StyleSheet.absoluteFill, pitchBallStyle]}>
                  <BallOnPitch width={pitchWidth} height={pitchHeight} />
                </Animated.View>
              </View>
            </Animated.View>
          </View>
        </View>

        {/* ---- Copy ------------------------------------------------------ */}
        <View style={styles.panel}>
          <Rise clock={clock} from={4100} to={4360} distance={6} style={styles.eyebrowRow}>
            <View style={styles.eyebrowRule} />
            <Text style={styles.eyebrow}>KAHE SPORTS ARENA</Text>
          </Rise>

          <View style={styles.maskLine}>
            <Rise clock={clock} from={4150} to={4460} distance={14}>
              <Text accessibilityRole="header" style={styles.headline}>
                Book your turf
              </Text>
            </Rise>
          </View>
          <View style={styles.maskLine}>
            <Rise clock={clock} from={4220} to={4530} distance={14}>
              <Text style={styles.headline}>in seconds.</Text>
            </Rise>
          </View>

          <Rise clock={clock} from={4290} to={4600} distance={8}>
            <Text style={styles.subtitle}>Pick a date and a slot. Free for every KAHE student.</Text>
          </Rise>

          {/* ---- Stat strip ---------------------------------------------- */}
          <Rise clock={clock} from={4360} to={4670} distance={10} style={styles.stats}>
            {STATS.map((item, index) => {
              const staggerDelay = index * 60;
              return (
                <StatCell
                  key={item.label}
                  clock={clock}
                  value={item.value}
                  label={item.label}
                  showDivider={index > 0}
                  delay={staggerDelay}
                />
              );
            })}
          </Rise>

          {/* ---- Action -------------------------------------------------- */}
          <Rise clock={clock} from={4430} to={4740} distance={10} style={styles.action}>
            <CTAButton reduced={reduced} onPress={getStarted} pageReady={pageReady} />
          </Rise>

          {/* ---- Footer -------------------------------------------------- */}
          <Rise clock={clock} from={4530} to={4900} distance={0} style={styles.footer}>
            <View style={styles.footerRule} />
            <View style={styles.footerRow}>
              <Text style={styles.footnote}>Terms and privacy apply</Text>
              <View style={styles.footerLinks}>
                <Animated.View>
                  <Pressable
                    accessibilityRole="link"
                    style={({ pressed }) => [
                      styles.legalLink,
                      { 
                        opacity: pressed ? 0.6 : 1,
                        transform: [{ scale: pressed ? 0.95 : 1 }],
                      },
                    ]}
                    onPress={() => openDoc("terms")}
                  >
                    <Text style={styles.legalLinkText}>Terms</Text>
                  </Pressable>
                </Animated.View>
                <Text style={styles.footnote}>·</Text>
                <Animated.View>
                  <Pressable
                    accessibilityRole="link"
                    style={({ pressed }) => [
                      styles.legalLink,
                      { 
                        opacity: pressed ? 0.6 : 1,
                        transform: [{ scale: pressed ? 0.95 : 1 }],
                      },
                    ]}
                    onPress={() => openDoc("privacy")}
                  >
                    <Text style={styles.legalLinkText}>Privacy</Text>
                  </Pressable>
                </Animated.View>
              </View>
            </View>
          </Rise>
        </View>
      </View>

      {/* The opening brand: the header lockup itself, alone in the middle of the
          page at 1.6x, then back into the header corner. */}
      {launching && !reduced && !pageReady && brandWidth > 0 ? (
        <IntroScenes
          clock={clock}
          brand={{ x: spacing.page, y: headerTop, w: brandWidth, h: HEADER_TILE }}
          screenWidth={width}
          screenHeight={height}
        >
          <BrandLockup />
        </IntroScenes>
      ) : null}

      {/* Scene 3: the ball drop, drawn over the page it becomes. It leaves as
          soon as the page is complete, so nothing keeps drawing behind it. */}
      {launching && pitchBox && !reduced && !pageReady ? (
        <LaunchFilm
          clock={clock}
          target={pitchBox}
          heroSize={heroBall}
          pitchBallSize={pitchBall}
          screenWidth={width}
          screenHeight={height}
        />
      ) : null}

      <InfoSheet
        visible={doc !== null}
        title={doc ? INFO_DOCS[doc].title : ""}
        subtitle={doc ? INFO_DOCS[doc].subtitle : undefined}
        onClose={() => setDoc(null)}
      >
        {doc
          ? INFO_DOCS[doc].sections.map((section) => (
              <View key={section.heading} style={{ marginBottom: spacing.lg }}>
                <Text style={[typography.titleMd, { color: colors.onSurface }]}>{section.heading}</Text>
                <Text
                  style={[
                    typography.bodyMd,
                    { color: colors.onSurfaceMuted, marginTop: 4, lineHeight: 21 },
                  ]}
                >
                  {section.body}
                </Text>
              </View>
            ))
          : null}
      </InfoSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.primaryDeep },
  topSheen: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 220,
  },
  baseScrim: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 380,
  },
  // The app's page margin is 20 on every screen; this page keeps it too.
  content: { flex: 1, paddingHorizontal: spacing.page },
  // Note: paddingTop is handled dynamically with insets in the component

  // The header band: a faint white glass over the green, one hairline, one
  // soft drop. It holds the brand and the campus tag on one 44 line.
  header: {
    paddingHorizontal: spacing.page,
    paddingBottom: spacing.md,
    backgroundColor: colors.onPrimaryFaint,
    borderBottomWidth: 1,
    borderBottomColor: colors.onPrimaryLine,
    ...shadows.sm,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.xs,
    height: 44,
    minWidth: 0,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    flex: 1,
    minWidth: 0,
  },
  // The tile takes the same 12 radius as every control in the app, so the
  // header reads as part of the system rather than a sticker on top of it.
  logoTile: {
    width: HEADER_TILE,
    height: HEADER_TILE,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    ...shadows.sm,
  },
  logoMark: { width: 30, height: 29 },
  lockup: { justifyContent: "center", flex: 1, minWidth: 0, paddingVertical: 2 },
  // Title and subtitle use the app's own header pair: a 600 title over one
  // muted 13-scale line, with a light track so the caps stay open.
  wordmark: {
    ...typography.titleMd,
    fontSize: 15,
    lineHeight: 19,
    letterSpacing: 0.5,
    color: colors.onPrimary,
  },
  wordmarkSub: {
    ...typography.bodySm,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.08,
    color: colors.onPrimaryMuted,
    marginTop: 2,
  },
  // No pill, no border: the campus label sits quietly at the edge, the way the
  // other green headers in the app show a label.
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 28,
    paddingLeft: 2,
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: colors.onPrimary,
  },
  statusText: {
    ...typography.labelSm,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.5,
    color: colors.onPrimaryMuted,
  },

  stage: { flex: 1, alignItems: "center", justifyContent: "center" },

  panel: { width: "100%", maxWidth: layout.landingContentWidth, alignSelf: "center" },
  eyebrowRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  eyebrowRule: {
    width: 20,
    height: 1,
    backgroundColor: colors.onPrimaryMuted,
  },
  eyebrow: {
    ...typography.labelSm,
    color: colors.onPrimaryMuted,
    letterSpacing: 1.8,
  },
  maskLine: { overflow: "hidden" },
  headline: {
    ...typography.display,
    color: colors.onPrimary,
    letterSpacing: -0.9,
  },
  subtitle: {
    ...typography.bodyMd,
    color: colors.veil,
    marginTop: spacing.md,
    maxWidth: 300,
    lineHeight: 22,
  },

  stats: {
    flexDirection: "row",
    alignItems: "stretch",
    marginTop: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.onPrimaryLine,
    backgroundColor: colors.onPrimaryFaint,
  },
  statCell: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingHorizontal: spacing.xs,
  },
  statDivider: {
    borderLeftWidth: 1,
    borderLeftColor: colors.onPrimaryLine,
  },
  statValue: {
    ...typography.titleMd,
    color: colors.onPrimary,
    fontVariant: ["tabular-nums"],
  },
  statLabel: {
    ...typography.fine,
    color: colors.onPrimaryMuted,
    textAlign: "center",
  },

  action: { marginTop: spacing.lg },
  cta: {
    minHeight: layout.ctaHeight,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    justifyContent: "center",
    overflow: "hidden",
  },
  ctaInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    minHeight: layout.ctaHeight,
    paddingHorizontal: spacing.xl,
  },
  ctaText: {
    ...typography.labelLg,
    color: colors.primary,
    letterSpacing: 0.2,
  },
  ctaArrow: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
  },
  sheen: {
    position: "absolute",
    top: -40,
    bottom: -40,
    width: 80,
  },

  footer: { marginTop: spacing.md },
  footerRule: {
    height: 1,
    backgroundColor: colors.onPrimaryLine,
    opacity: 0.6,
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    minHeight: 44,
  },
  footnote: {
    ...typography.fine,
    color: colors.onPrimaryMuted,
    letterSpacing: 0.2,
  },
  footerLinks: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  legalLink: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 2,
  },
  legalLinkText: {
    ...typography.fine,
    color: colors.onPrimary,
    opacity: 0.86,
    textDecorationLine: "underline",
  },
});
