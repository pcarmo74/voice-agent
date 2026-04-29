import "server-only";

import { getAdminDb } from "@/lib/firebase/admin";
import type { MessageDoc } from "@/types";

type MessageUpsertData = Partial<Omit<MessageDoc, "id" | "createdAt">>;

/**
 * Upsert a message keyed by Twilio SID. Doc id == twilioSid so webhook
 * retries (status callbacks updating the same SID) are idempotent.
 */
export async function upsertMessage(
  twilioSid: string,
  data: MessageUpsertData,
): Promise<string> {
  const ref = getAdminDb().collection("messages").doc(twilioSid);
  const snapshot = await ref.get();
  const now = new Date();

  if (snapshot.exists) {
    await ref.set({ ...data, twilioSid }, { merge: true });
  } else {
    await ref.set({
      ...data,
      twilioSid,
      mediaUrls: data.mediaUrls ?? [],
      createdAt: now,
    });
  }

  return twilioSid;
}
