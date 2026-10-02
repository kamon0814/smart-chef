/**
 * Secure storage wrapper
 * - Native: expo-secure-store (Keychain/EncryptedSharedPreferences)
 * - Web or fallback: AsyncStorage
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

let SecureStore: typeof import("expo-secure-store") | null = null;
try {
  SecureStore = require("expo-secure-store");
} catch {
  SecureStore = null;
}

type StorageBackend = "secure" | "async";

async function getBackend(): Promise<StorageBackend> {
  if (Platform.OS === "web") return "async";
  try {
    if (!SecureStore) return "async";
    const available = await SecureStore.isAvailableAsync();
    return available ? "secure" : "async";
  } catch {
    return "async";
  }
}

export async function getItem(key: string): Promise<string | null> {
  const backend = await getBackend();
  if (backend === "secure") {
    if (!SecureStore) return null;
    return SecureStore.getItemAsync(key);
  }
  return AsyncStorage.getItem(key);
}

export async function setItem(key: string, value: string): Promise<void> {
  const backend = await getBackend();
  if (backend === "secure") {
    if (!SecureStore) return;
    await SecureStore.setItemAsync(key, value, {
      keychainAccessible:
        SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY ?? undefined,
    });
    return;
  }
  await AsyncStorage.setItem(key, value);
}

export async function removeItem(key: string): Promise<void> {
  const backend = await getBackend();
  if (backend === "secure") {
    if (!SecureStore) return;
    await SecureStore.deleteItemAsync(key);
    return;
  }
  await AsyncStorage.removeItem(key);
}
