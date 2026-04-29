import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  type UserCredential,
} from "firebase/auth";
import { getFirebaseAuth } from "./client";

async function syncSessionCookie(): Promise<void> {
  const user = getFirebaseAuth().currentUser;
  if (!user) return;
  const idToken = await user.getIdToken();
  await fetch("/api/login", {
    method: "POST",
    headers: { Authorization: `Bearer ${idToken}` },
  });
}

async function clearSessionCookie(): Promise<void> {
  await fetch("/api/logout", { method: "GET" });
}

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<UserCredential> {
  const credential = await signInWithEmailAndPassword(
    getFirebaseAuth(),
    email,
    password,
  );
  await syncSessionCookie();
  return credential;
}

export async function signUpWithEmail(
  email: string,
  password: string,
): Promise<UserCredential> {
  const credential = await createUserWithEmailAndPassword(
    getFirebaseAuth(),
    email,
    password,
  );
  await syncSessionCookie();
  return credential;
}

export async function signOutUser(): Promise<void> {
  await signOut(getFirebaseAuth());
  await clearSessionCookie();
}
