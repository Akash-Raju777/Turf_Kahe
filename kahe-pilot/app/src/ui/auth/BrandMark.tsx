import { Image, View } from "react-native";
import { colors, shadows } from "../../theme";

/** The official KAHE mark in a softly elevated tile. No other logo is used. */
export function BrandMark({
  size = 58,
  tone = "light",
}: {
  size?: number;
  tone?: "light" | "glass";
}) {
  const glass = tone === "glass";
  return (
    <View
      style={{
        width: size * 1.28,
        height: size * 1.12,
        borderRadius: size * 0.38,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: glass ? "rgba(255,255,255,0.14)" : colors.surface,
        borderWidth: 1,
        borderColor: glass ? "rgba(255,255,255,0.24)" : colors.outlineVariant,
        ...(glass ? null : shadows.sm),
      }}
    >
      <Image
        source={require("../../../assets/kahe-logo.png")}
        style={{ width: size, height: size * 0.92 }}
        resizeMode="contain"
        accessibilityLabel="Karpagam Academy of Higher Education logo"
      />
    </View>
  );
}
