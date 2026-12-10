import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// Tokens go in the Keychain / Keystore on phones. SecureStore has no web
// version, so the web build falls back to AsyncStorage (localStorage).
const secure = Platform.OS !== 'web';

export async function getSecret(key: string) {
  return secure ? SecureStore.getItemAsync(key) : AsyncStorage.getItem(key);
}

export async function setSecret(key: string, value: string) {
  return secure ? SecureStore.setItemAsync(key, value) : AsyncStorage.setItem(key, value);
}

export async function deleteSecret(key: string) {
  return secure ? SecureStore.deleteItemAsync(key) : AsyncStorage.removeItem(key);
}
