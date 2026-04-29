import "server-only";

import { getAdminDb } from "@/lib/firebase/admin";
import type { ContactDoc } from "@/types";

export async function findContactByE164(
  uid: string,
  e164: string,
): Promise<ContactDoc | null> {
  const snapshot = await getAdminDb()
    .collection("contacts")
    .where("uid", "==", uid)
    .where("e164", "==", e164)
    .limit(1)
    .get();

  if (snapshot.empty) return null;

  const docSnap = snapshot.docs[0];
  return { id: docSnap.id, ...docSnap.data() } as ContactDoc;
}

export async function findOrCreateContact(
  uid: string,
  e164: string,
): Promise<{ id: string; created: boolean }> {
  const existing = await findContactByE164(uid, e164);
  if (existing) return { id: existing.id, created: false };

  const now = new Date();
  const ref = await getAdminDb().collection("contacts").add({
    uid,
    e164,
    name: "",
    notes: "",
    tags: [],
    lastContactedAt: now,
    createdAt: now,
    updatedAt: now,
  });
  return { id: ref.id, created: true };
}

export async function touchContactLastContactedAt(
  id: string,
  at: Date = new Date(),
): Promise<void> {
  await getAdminDb()
    .collection("contacts")
    .doc(id)
    .update({ lastContactedAt: at, updatedAt: at });
}
