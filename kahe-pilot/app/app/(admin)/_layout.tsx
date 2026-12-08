import { Stack, Redirect } from "expo-router";
import { useSession } from "@/src/auth/session";
import { colors } from "@/src/theme";

export default function AdminLayout() {
  const { state } = useSession();
  if (state.status === "loading") return null;
  if (state.status !== "authenticated") return <Redirect href="/(auth)/login" />;
  if (state.session.user.role !== "admin") return <Redirect href="/(tabs)" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surfaceTint } }} />;
}
