import { FirebaseApp, getApps, initializeApp } from "firebase/app";
import {
  Auth,
  User,
  UserCredential,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from "firebase/auth";
import { FIREBASE_CONFIG } from "../config";

let app: FirebaseApp | null = null;
let auth: Auth | null = null;

export function isFirebaseConfigured(): boolean {
  return Boolean(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId && FIREBASE_CONFIG.appId);
}

/**
 * Google sign-in needs an OAuth client/ID-token provider configured for the
 * platform. None is configured in this project, so the app must not offer the
 * button: an unconfigured provider would only produce a dead end.
 */
export function isGoogleSignInAvailable(): boolean {
  return false;
}

export function getFirebaseApp(): FirebaseApp {
  if (!app) app = getApps()[0] ?? initializeApp(FIREBASE_CONFIG);
  return app;
}

export function getFirebaseAuth(): Auth {
  if (auth) return auth;
  const firebaseApp = getFirebaseApp();
  // The installed Firebase JS bundle does not expose the React Native
  // persistence adapter. Keep auth initialization centralized so the adapter
  // can be enabled when the production Firebase setup is added.
  auth = getAuth(firebaseApp);
  return auth;
}

export function observeFirebaseAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(getFirebaseAuth(), callback);
}

export function signInWithCollegeEmail(email: string, password: string): Promise<UserCredential> {
  return signInWithEmailAndPassword(getFirebaseAuth(), email.trim().toLowerCase(), password);
}

export async function registerWithCollegeEmail(email: string, password: string): Promise<UserCredential> {
  const credential = await createUserWithEmailAndPassword(getFirebaseAuth(), email.trim().toLowerCase(), password);
  await sendEmailVerification(credential.user);
  return credential;
}

export function sendCollegePasswordReset(email: string): Promise<void> {
  return sendPasswordResetEmail(getFirebaseAuth(), email.trim().toLowerCase());
}

export function sendCollegeVerificationEmail(): Promise<void> {
  const user = getFirebaseAuth().currentUser;
  if (!user) return Promise.reject(new Error("No signed-in account."));
  return sendEmailVerification(user);
}

/** Sets the display name on the Firebase account (profile copy lives in our store). */
export async function setFirebaseDisplayName(name: string): Promise<void> {
  const user = getFirebaseAuth().currentUser;
  if (!user) return;
  await updateProfile(user, { displayName: name });
}

/** Re-fetches the Firebase account so emailVerified reflects the latest state. */
export async function reloadFirebaseUser(): Promise<boolean> {
  const user = getFirebaseAuth().currentUser;
  if (!user) return false;
  await reload(user);
  return user.emailVerified;
}

/** Friendly copy for the Firebase auth error codes the app can hit. */
export function authErrorMessage(error: unknown): string {
  const code = (error as { code?: string } | null)?.code ?? "";
  switch (code) {
    case "auth/invalid-email":
      return "That email address is not valid.";
    case "auth/user-disabled":
      return "This account has been disabled. Contact the sports office.";
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "Incorrect email or password. Check both and try again.";
    case "auth/email-already-in-use":
      return "An account already exists for this email. Please log in instead.";
    case "auth/weak-password":
      return "Choose a stronger password (at least 8 characters).";
    case "auth/too-many-requests":
      return "Too many attempts. Wait a moment and try again.";
    case "auth/network-request-failed":
      return "Network unavailable. Check your connection and try again.";
    case "auth/requires-recent-login":
      return "Please sign in again to continue.";
    default:
      return error instanceof Error && error.message
        ? error.message
        : "Could not complete the request. Please try again.";
  }
}

export function signOutOfFirebase(): Promise<void> {
  return signOut(getFirebaseAuth());
}
