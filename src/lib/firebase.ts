import { initializeApp, type FirebaseApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaV3Provider, type AppCheck } from "firebase/app-check";
import { getAuth, signInAnonymously, type Auth, type User } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import { getAI, GoogleAIBackend, type AI } from "firebase/ai";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.appId &&
    firebaseConfig.apiKey !== "your-api-key"
);

let firebaseApp: FirebaseApp | null = null;
let appCheckInstance: AppCheck | null = null;
let aiInstance: AI | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

if (isFirebaseConfigured) {
  firebaseApp = initializeApp(firebaseConfig);

  // Rule 9: Initialize Firebase App Check BEFORE calling getAI()
  const debugTokenEnv = import.meta.env.VITE_APPCHECK_DEBUG_TOKEN as string | undefined;
  const recaptchaSiteKey = import.meta.env.VITE_RECAPTCHA_V3_SITE_KEY as string | undefined;

  if (import.meta.env.DEV && debugTokenEnv) {
    const globalSelf = self as unknown as Record<string, unknown>;
    globalSelf.FIREBASE_APPCHECK_DEBUG_TOKEN =
      debugTokenEnv === "true" ? true : debugTokenEnv;
  }

  const effectiveSiteKey =
    recaptchaSiteKey && recaptchaSiteKey !== "your-recaptcha-v3-site-key"
      ? recaptchaSiteKey
      : import.meta.env.DEV && debugTokenEnv
        ? "6Le-dev-debug-token-active-placeholder"
        : undefined;

  if (effectiveSiteKey) {
    try {
      appCheckInstance = initializeAppCheck(firebaseApp, {
        provider: new ReCaptchaV3Provider(effectiveSiteKey),
        isTokenAutoRefreshEnabled: true,
      });
    } catch (err) {
      console.warn("[VaultBrief] App Check initialization skipped:", err);
    }
  }

  // Rule 2: Initialize Firebase AI Logic with GoogleAIBackend (Gemini Developer API, free tier)
  aiInstance = getAI(firebaseApp, { backend: new GoogleAIBackend() });
  authInstance = getAuth(firebaseApp);
  dbInstance = getFirestore(firebaseApp);
}

export function getFirebaseAI(): AI {
  if (!aiInstance) {
    throw new Error(
      "Firebase is not configured. Add your VITE_FIREBASE_* keys to .env.local and restart Vite."
    );
  }
  return aiInstance;
}

export async function ensureAnonymousUser(): Promise<User | null> {
  if (!authInstance) return null;
  if (authInstance.currentUser) return authInstance.currentUser;
  const credential = await signInAnonymously(authInstance);
  return credential.user;
}

export { firebaseApp, appCheckInstance, aiInstance, authInstance, dbInstance };
