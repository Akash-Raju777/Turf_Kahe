import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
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

const SHEEN_SECONDS = 6200;

/** Side of the logo tile in the header. The opening tile lands on it. */
const HEADER_TILE = 44;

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
 * The KAHE mark with "KAHE TURF" over "Karpagam Academy". One component for the
 * header and for the opening, so the opening is literally the header brand,
 * larger; it cannot drift from the header.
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
        <Text style={styles.wordmarkSub} numberOfLines={1}>
          Karpagam Academy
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
    const e = ramp(clock.value, from, to);
    return { opacity: e, transform: [{ translateY: (1 - e) * distance }] };
  });

  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

/** A pale band that crosses the button on a slow loop. */
function ButtonSheen({ active }: { active: boolean }) {
  const sweep = useSharedValue(0);

  useEffect(() => {
    if (!active) {
      sweep.value = 0;
      return;
    }
    sweep.value = withDelay(
      1800,
      withRepeat(
        withTiming(1, { duration: SHEEN_SECONDS, easing: Easing.inOut(Easing.quad) }),
        -1,
        false
      )
    );
    return () => cancelAnimation(sweep);
  }, [active, sweep]);

  const style = useAnimatedStyle(() => ({
    opacity: sweep.value <= 0 || sweep.value >= 1 ? 0 : Math.sin(Math.PI * sweep.value) * 0.34,
    transform: [{ translateX: -80 + sweep.value * 440 }, { rotate: "16deg" }],
  }));

  if (!active) return null;

  return (
    <Animated.View pointerEvents="none" style={[styles.sheen, style]}>
      <LinearGradient
        colors={[colors.primaryDeep, colors.primary, colors.primaryDeep]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{ flex: 1, opacity: 0.16 }}
      />
    </Animated.View>
  );
}

/** The status dot: a slow breath, nothing more. */
function StatusDot({ active }: { active: boolean }) {
  const breath = useSharedValue(0);

  useEffect(() => {
    if (!active) {
      breath.value = 0;
      return;
    }
    breath.value = withRepeat(
      withTiming(1, { duration: 2400, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
    return () => cancelAnimation(breath);
  }, [active, breath]);

  const style = useAnimatedStyle(() => ({
    opacity: 0.45 + breath.value * 0.55,
    transform: [{ scale: 1 + breath.value * 0.12 }],
  }));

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
      clock.value = withTiming(LAUNCH_END, { duration: LAUNCH_END, easing: Easing.linear });
    }, 160);
    return () => clearTimeout(timer);
  }, [clock, launching, pitchBox, reduced]);

  // Safety: if the pitch cannot be measured on a device, the page must still
  // arrive. One retry, then the page is simply shown complete.
  useEffect(() => {
    if (!launching || reduced) return;
    const retry = setTimeout(() => {
      if (!filmStarted.current) measurePitch();
    }, 120);
    const guard = setTimeout(() => {
      if (!filmStarted.current) {
        filmStarted.current = true;
        clock.value = LAUNCH_END;
      }
    }, 1400);
    return () => {
      clearTimeout(retry);
      clearTimeout(guard);
    };
  }, [clock, launching, measurePitch, reduced]);

  // The pitch grows out of the point where the ball landed.
  const pitchStyle = useAnimatedStyle(() => {
    const e = ramp(clock.value, LAUNCH_PITCH_IN, LAUNCH_PITCH_FULL);
    return {
      opacity: Math.min(1, e * 1.5),
      transform: [{ translateY: (1 - e) * 16 }],
    };
  });

  // The rolling ball of the pitch fades in exactly where the big ball stopped.
  const pitchBallStyle = useAnimatedStyle(() => ({
    opacity: ramp(clock.value, LAUNCH_SWAP_START, LAUNCH_SWAP_END),
  }));

  const headerTop = insets.top + spacing.lg;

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
    router.push("/(auth)/login");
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
        style={StyleSheet.absoluteFill}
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
      <Rise clock={clock} from={INTRO_BRAND_SETTLE_OUT - 100} to={INTRO_BRAND_SETTLE_OUT + 80} distance={0}>
        <View style={[styles.header, { paddingTop: headerTop }]}>
          <View style={styles.headerRow}>
            <BrandLockup onWidth={setBrandWidth} />
            <Rise clock={clock} from={INTRO_BRAND_SETTLE_OUT + 40} to={INTRO_BRAND_SETTLE_OUT + 220} distance={4}>
              <View style={styles.statusPill}>
                <StatusDot active={!reduced} />
                <Text style={styles.statusText}>KAHE CAMPUS</Text>
              </View>
            </Rise>
          </View>
        </View>
      </Rise>

      <View
        style={[
          styles.content,
          { paddingBottom: insets.bottom + spacing.xl },
        ]}
      >
        {/* ---- Turf mark ------------------------------------------------ */}
        <View
          style={styles.stage}
          onLayout={(event) => setStageHeight(event.nativeEvent.layout.height)}
        >
          {/* The wrapper keeps the true layout box; the pitch grows inside it. */}
          <View ref={pitchRef} onLayout={measurePitch} style={{ width: pitchWidth, height: pitchHeight }}>
            <Animated.View style={[StyleSheet.absoluteFill, pitchStyle]}>
              <View style={{ width: pitchWidth, height: pitchHeight }}>
                <PitchMark width={pitchWidth} height={pitchHeight} />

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
          <Rise clock={clock} from={4200} to={4500} distance={8} style={styles.eyebrowRow}>
            <View style={styles.eyebrowRule} />
            <Text style={styles.eyebrow}>KAHE SPORTS ARENA</Text>
          </Rise>

          <View style={styles.maskLine}>
            <Rise clock={clock} from={4260} to={4620} distance={18}>
              <Text accessibilityRole="header" style={styles.headline}>
                Book your turf
              </Text>
            </Rise>
          </View>
          <View style={styles.maskLine}>
            <Rise clock={clock} from={4340} to={4700} distance={18}>
              <Text style={styles.headline}>in seconds.</Text>
            </Rise>
          </View>

          <Rise clock={clock} from={4420} to={4780} distance={10}>
            <Text style={styles.subtitle}>Pick a date and a slot. Free for every KAHE student.</Text>
          </Rise>

          {/* ---- Stat strip ---------------------------------------------- */}
          <Rise clock={clock} from={4500} to={4860} distance={12} style={styles.stats}>
            {STATS.map((item, index) => (
              <View key={item.label} style={[styles.statCell, index > 0 && styles.statDivider]}>
                <Text style={styles.statValue}>{item.value}</Text>
                <Text style={styles.statLabel} numberOfLines={1}>
                  {item.label}
                </Text>
              </View>
            ))}
          </Rise>

          {/* ---- Action -------------------------------------------------- */}
          <Rise clock={clock} from={4580} to={4940} distance={12} style={styles.action}>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="Get Started"
              accessibilityHint="Opens the sign in screen"
              onPress={getStarted}
              scaleTo={motion.landingPressScale}
              style={{ ...styles.cta, ...shadows.lg }}
            >
              <ButtonSheen active={!reduced} />
              <View style={styles.ctaInner}>
                <Text style={styles.ctaText}>Get Started</Text>
                <View style={styles.ctaArrow}>
                  <Ionicons name="arrow-forward" size={15} color={colors.onPrimary} />
                </View>
              </View>
            </PressableScale>
          </Rise>

          {/* ---- Footer -------------------------------------------------- */}
          <Rise clock={clock} from={4700} to={5100} distance={0} style={styles.footer}>
            <View style={styles.footerRule} />
            <View style={styles.footerRow}>
              <Text style={styles.footnote}>Terms and privacy apply</Text>
              <View style={styles.footerLinks}>
                <Pressable
                  accessibilityRole="link"
                  style={styles.legalLink}
                  onPress={() => openDoc("terms")}
                >
                  <Text style={styles.legalLinkText}>Terms</Text>
                </Pressable>
                <Text style={styles.footnote}>·</Text>
                <Pressable
                  accessibilityRole="link"
                  style={styles.legalLink}
                  onPress={() => openDoc("privacy")}
                >
                  <Text style={styles.legalLinkText}>Privacy</Text>
                </Pressable>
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
  content: { flex: 1, paddingHorizontal: spacing.page, paddingTop: spacing.md },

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
    gap: spacing.sm,
    height: 44,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    flexShrink: 1,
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
  lockup: { justifyContent: "center", flexShrink: 1 },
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
    letterSpacing: 0.1,
    color: colors.onPrimaryMuted,
    marginTop: 1,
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
    top: -30,
    bottom: -30,
    width: 56,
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
