/**
 * Device-local storage used ONLY by MockApi (Phase 1).
 * Screens never touch this directly — they go through src/services/api.ts.
 * Phase 2: this file is replaced by the HTTP client; screens are unchanged.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";

declare const __DEV__: boolean;

const PREFIX = "kahe_turf_v1";

export const storage = {
  /**
   * Reads and parses a value. A corrupted entry must never crash the app on
   * launch: unparsable JSON is reported in development and treated as missing,
   * so the seeding/repair logic can rebuild it.
   */
  async get<T>(key: string): Promise<T | null> {
    const raw = await AsyncStorage.getItem(`${PREFIX}:${key}`);
    if (raw === null) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      if (typeof __DEV__ !== "undefined" && __DEV__) {
        console.warn(`[storage] Ignoring unreadable value for key "${key}".`);
      }
      return null;
    }
  },
  async set<T>(key: string, value: T): Promise<void> {
    await AsyncStorage.setItem(`${PREFIX}:${key}`, JSON.stringify(value));
  },
  async remove(key: string): Promise<void> {
    await AsyncStorage.removeItem(`${PREFIX}:${key}`);
  },
};
