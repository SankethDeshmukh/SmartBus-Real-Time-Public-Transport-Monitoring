import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import { getDatabase, type Database } from "firebase/database";
import { getAuth, type Auth } from "firebase/auth";

export interface FirebaseConfigStatus {
  isConfigured: boolean;
  missingKeys: string[];
  databaseURL: string | null;
  projectId: string | null;
}

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID as string | undefined,
};

const REQUIRED_KEYS: Array<keyof typeof firebaseConfig> = [
  "apiKey",
  "authDomain",
  "databaseURL",
  "projectId",
  "appId",
];

const missingKeys = REQUIRED_KEYS.filter((k) => {
  const value = firebaseConfig[k];
  return !value || value.includes("your_") || value.trim().length === 0;
});

export const firebaseConfigStatus: FirebaseConfigStatus = {
  isConfigured: missingKeys.length === 0,
  missingKeys,
  databaseURL: firebaseConfig.databaseURL ?? null,
  projectId: firebaseConfig.projectId ?? null,
};

let firebaseApp: FirebaseApp | null = null;
let realtimeDb: Database | null = null;
let firebaseAuth: Auth | null = null;

if (firebaseConfigStatus.isConfigured) {
  firebaseApp = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  realtimeDb = getDatabase(firebaseApp);
  firebaseAuth = getAuth(firebaseApp);
}

export { firebaseApp, realtimeDb, firebaseAuth };
