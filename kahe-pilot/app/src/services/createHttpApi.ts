import { Alert, Platform } from "react-native";
import { CryptoDigestAlgorithm, digestStringAsync, randomUUID } from "expo-crypto";
import type { Booking } from "../types";
import { HttpApi, HttpApiError } from "./httpApi";
import { storage } from "./storage";

async function accessSecureStore<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch {
    throw new HttpApiError("SECURE_STORAGE_UNAVAILABLE", "Could not access your secure session storage. Unlock your device and try again.");
  }
}

function confirmBlock(bookings: Booking[]): Promise<boolean> {
  const title = "Cancel affected bookings?";
  const message = [
    "Blocking this slot will cancel these bookings and notify the students.",
    ...bookings.map((booking) => `${booking.studentName} · ${booking.id} · ${booking.date} ${booking.slotStart}–${booking.slotEnd}`),
  ].join("\n\n");
  if (Platform.OS === "web") return Promise.resolve(globalThis.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: "Go back", style: "cancel", onPress: () => resolve(false) },
      { text: "Block and cancel", style: "destructive", onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}

export function createHttpApi(baseUrl: string): HttpApi {
  let key: Promise<string> | undefined;
  const getKey = () => key ??= digestStringAsync(CryptoDigestAlgorithm.SHA256, baseUrl)
    .then((hash) => `kahe_turf.jwt.${hash}`);
  let webToken: string | null = null;
  const withSecureStore = <T>(action: (store: typeof import("expo-secure-store"), key: string) => Promise<T>) =>
    accessSecureStore(async () => action(await import("expo-secure-store"), await getKey()));
  // Native credentials are device protected. The web session lives only in memory.
  const credentials = Platform.OS === "web" ? {
    read: async () => webToken,
    write: async (token: string) => { webToken = token; },
    clear: async () => { webToken = null; },
  } : {
    read: () => withSecureStore((store, key) => store.getItemAsync(key)),
    write: (token: string) => withSecureStore((store, key) =>
      store.setItemAsync(key, token, { keychainAccessible: store.WHEN_UNLOCKED_THIS_DEVICE_ONLY })),
    clear: () => withSecureStore((store, key) => store.deleteItemAsync(key)),
  };
  // A short label for the session record. Never personal data.
  const deviceLabel = Platform.OS === "web" ? "Web browser"
    : Platform.OS === "ios" ? "iPhone or iPad app" : "Android app";
  return new HttpApi({ baseUrl, credentials, device: storage, createId: randomUUID, confirmBlock, deviceLabel });
}
