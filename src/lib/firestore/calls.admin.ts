import "server-only";

import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import type { CallDoc, CallTranscriptSegment } from "@/types";

type CallUpsertData = Partial<Omit<CallDoc, "id" | "createdAt">>;

/**
 * Upsert a call doc keyed by Vapi call id. Doc id == vapiCallId so webhook
 * retries are naturally idempotent.
 */
export async function upsertCall(
  vapiCallId: string,
  data: CallUpsertData,
): Promise<string> {
  const ref = getAdminDb().collection("calls").doc(vapiCallId);
  const snapshot = await ref.get();
  const now = new Date();

  if (snapshot.exists) {
    await ref.set({ ...data, vapiCallId }, { merge: true });
  } else {
    await ref.set({
      ...data,
      vapiCallId,
      transcript: data.transcript ?? [],
      createdAt: now,
    });
  }

  return vapiCallId;
}

export async function appendTranscript(
  callId: string,
  segment: CallTranscriptSegment,
): Promise<void> {
  await getAdminDb()
    .collection("calls")
    .doc(callId)
    .update({ transcript: FieldValue.arrayUnion(segment) });
}

export async function updateCall(
  callId: string,
  data: CallUpsertData,
): Promise<void> {
  await getAdminDb().collection("calls").doc(callId).set(data, { merge: true });
}
