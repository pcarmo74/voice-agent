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
import type { AssistantDoc } from "@/types";

type AssistantInput = Omit<
  AssistantDoc,
  "id" | "uid" | "createdAt" | "updatedAt"
>;

export async function listAssistants(uid: string): Promise<AssistantDoc[]> {
  const ref = collection(getFirebaseDb(), "assistants");
  const q = query(ref, where("uid", "==", uid), orderBy("createdAt", "desc"));
  const snapshot = await getDocs(q);

  return snapshot.docs.map(
    (d) => ({ id: d.id, ...d.data() }) as AssistantDoc,
  );
}

export async function getAssistant(id: string): Promise<AssistantDoc | null> {
  const ref = doc(getFirebaseDb(), "assistants", id);
  const snapshot = await getDoc(ref);
  if (!snapshot.exists()) return null;
  return { id: snapshot.id, ...snapshot.data() } as AssistantDoc;
}

export async function createAssistant(
  uid: string,
  data: AssistantInput,
): Promise<string> {
  const ref = collection(getFirebaseDb(), "assistants");
  const docRef = await addDoc(ref, {
    uid,
    ...data,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  return docRef.id;
}

export async function updateAssistant(
  id: string,
  data: Partial<AssistantInput>,
): Promise<void> {
  const ref = doc(getFirebaseDb(), "assistants", id);
  await updateDoc(ref, { ...data, updatedAt: new Date() });
}

export async function deleteAssistant(id: string): Promise<void> {
  const ref = doc(getFirebaseDb(), "assistants", id);
  await deleteDoc(ref);
}
