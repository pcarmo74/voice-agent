import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit as firestoreLimit,
  orderBy,
  query,
  where,
  type QueryConstraint,
} from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase/client";
import type { CallDoc } from "@/types";

interface ListCallsOptions {
  limit?: number;
  contactId?: string;
}

export async function listCalls(
  uid: string,
  opts: ListCallsOptions = {},
): Promise<CallDoc[]> {
  const ref = collection(getFirebaseDb(), "calls");
  const constraints: QueryConstraint[] = [where("uid", "==", uid)];

  if (opts.contactId) {
    constraints.push(where("contactId", "==", opts.contactId));
  }

  constraints.push(orderBy("createdAt", "desc"));

  if (opts.limit) {
    constraints.push(firestoreLimit(opts.limit));
  }

  const q = query(ref, ...constraints);
  const snapshot = await getDocs(q);

  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as CallDoc);
}

export async function getCall(id: string): Promise<CallDoc | null> {
  const ref = doc(getFirebaseDb(), "calls", id);
  const snapshot = await getDoc(ref);
  if (!snapshot.exists()) return null;
  return { id: snapshot.id, ...snapshot.data() } as CallDoc;
}
