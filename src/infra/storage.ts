// The app's small key-value store, not encrypted: preferences and the content and rule
// caches, which can be shown before the app is unlocked. Personal data goes in the vault.
// On the web, storage.web.ts takes its place.
import Storage from 'expo-sqlite/kv-store';

export default Storage;
