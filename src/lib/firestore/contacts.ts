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
import type { ContactDoc } from "@/types";

type ContactInput = Omit<
  ContactDoc,
  "id" | "uid" | "createdAt" | "updatedAt" | "lastContactedAt"
>;

export async function listContacts(uid: string): Promise<ContactDoc[]> {
  const ref = collection(getFirebaseDb(), "contacts");
  const q = query(ref, where("uid", "==", uid), orderBy("createdAt", "desc"));
  const snapshot = await getDocs(q);

  return snapshot.docs.map(
    (d) => ({ id: d.id, ...d.data() }) as ContactDoc,
  );
}

export async function getContact(id: string): Promise<ContactDoc | null> {
  const ref = doc(getFirebaseDb(), "contacts", id);
  const snapshot = await getDoc(ref);
  if (!snapshot.exists()) return null;
  return { id: snapshot.id, ...snapshot.data() } as ContactDoc;
}

export async function createContact(
  uid: string,
  data: ContactInput,
): Promise<string> {
  const ref = collection(getFirebaseDb(), "contacts");
  const docRef = await addDoc(ref, {
    uid,
    ...data,
    lastContactedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  return docRef.id;
}

export async function updateContact(
  id: string,
  data: Partial<ContactInput> & { lastContactedAt?: Date },
): Promise<void> {
  const ref = doc(getFirebaseDb(), "contacts", id);
  await updateDoc(ref, { ...data, updatedAt: new Date() });
}

export async function deleteContact(id: string): Promise<void> {
  const ref = doc(getFirebaseDb(), "contacts", id);
  await deleteDoc(ref);
}
