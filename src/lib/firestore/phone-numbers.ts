import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase/client";
import type { PhoneNumberDoc } from "@/types";

type PhoneNumberInput = Omit<PhoneNumberDoc, "id" | "uid" | "createdAt">;

export async function listPhoneNumbers(
  uid: string,
): Promise<PhoneNumberDoc[]> {
  const ref = collection(getFirebaseDb(), "phoneNumbers");
  const q = query(ref, where("uid", "==", uid), orderBy("createdAt", "desc"));
  const snapshot = await getDocs(q);

  return snapshot.docs.map(
    (d) => ({ id: d.id, ...d.data() }) as PhoneNumberDoc,
  );
}

export async function getPhoneNumber(
  id: string,
): Promise<PhoneNumberDoc | null> {
  const ref = doc(getFirebaseDb(), "phoneNumbers", id);
  const snapshot = await getDoc(ref);
  if (!snapshot.exists()) return null;
  return { id: snapshot.id, ...snapshot.data() } as PhoneNumberDoc;
}

export async function createPhoneNumber(
  uid: string,
  data: PhoneNumberInput,
): Promise<string> {
  const ref = collection(getFirebaseDb(), "phoneNumbers");
  const docRef = await addDoc(ref, {
    uid,
    ...data,
    createdAt: new Date(),
  });
  return docRef.id;
}

export async function updatePhoneNumber(
  id: string,
  data: Partial<PhoneNumberInput>,
): Promise<void> {
  const ref = doc(getFirebaseDb(), "phoneNumbers", id);
  await updateDoc(ref, data);
}

export async function deletePhoneNumber(id: string): Promise<void> {
  const ref = doc(getFirebaseDb(), "phoneNumbers", id);
  await deleteDoc(ref);
}
