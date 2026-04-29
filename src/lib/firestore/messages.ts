import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit as firestoreLimit,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase/client";
import type { MessageDoc } from "@/types";

/**
 * Returns the latest message per contact, newest first. Single-instance
 * scale: pulls a recent slice and dedupes by contactId in memory.
 */
export async function listInbox(
  uid: string,
  opts: { limit?: number } = {},
): Promise<MessageDoc[]> {
  const ref = collection(getFirebaseDb(), "messages");
  const q = query(
    ref,
    where("uid", "==", uid),
    orderBy("createdAt", "desc"),
    firestoreLimit(opts.limit ?? 200),
  );
  const snapshot = await getDocs(q);

  const seen = new Set<string>();
  const inbox: MessageDoc[] = [];
  for (const d of snapshot.docs) {
    const message = { id: d.id, ...d.data() } as MessageDoc;
    const key = message.contactId ?? `e164:${message.fromE164}|${message.toE164}`;
    if (seen.has(key)) continue;
    seen.add(key);
    inbox.push(message);
  }
  return inbox;
}

export async function listThread(
  uid: string,
  contactId: string,
): Promise<MessageDoc[]> {
  const ref = collection(getFirebaseDb(), "messages");
  const q = query(
    ref,
    where("uid", "==", uid),
    where("contactId", "==", contactId),
    orderBy("createdAt", "asc"),
  );
  const snapshot = await getDocs(q);

  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as MessageDoc);
}

export async function getMessage(id: string): Promise<MessageDoc | null> {
  const ref = doc(getFirebaseDb(), "messages", id);
  const snapshot = await getDoc(ref);
  if (!snapshot.exists()) return null;
  return { id: snapshot.id, ...snapshot.data() } as MessageDoc;
}
