import "server-only";

import type { Vapi } from "@vapi-ai/server-sdk";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  appendTranscript,
  updateCall,
  upsertCall,
} from "@/lib/firestore/calls.admin";
import { findOrCreateContact } from "@/lib/firestore/contacts.admin";
import type { CallDirection, CallStatus } from "@/types";

const VAPI_STATUS_MAP: Record<string, CallStatus> = {
  scheduled: "queued",
  queued: "queued",
  ringing: "ringing",
  "in-progress": "in-progress",
  forwarding: "in-progress",
  ended: "completed",
};

interface VapiCallRef {
  id?: string;
  type?: string;
  assistantId?: string;
  customer?: { number?: string };
  phoneNumber?: { number?: string };
  startedAt?: string;
  endedAt?: string;
  cost?: number;
}

function mapDirection(call: VapiCallRef | undefined): CallDirection {
  return call?.type === "inboundPhoneCall" ? "inbound" : "outbound";
}

/**
 * Resolve the user uid for a given Vapi call. Outbound calls already have
 * a Firestore doc keyed by vapiCallId (created by /api/calls/start), so we
 * read uid from there. Inbound calls trace uid via the assistant mapping.
 */
async function resolveUidForCall(
  vapiCallId: string,
  vapiAssistantId: string | undefined,
): Promise<string | null> {
  const existing = await getAdminDb()
    .collection("calls")
    .doc(vapiCallId)
    .get();
  if (existing.exists) {
    return (existing.data()?.uid as string | undefined) ?? null;
  }

  if (vapiAssistantId) {
    const snapshot = await getAdminDb()
      .collection("assistants")
      .where("vapiAssistantId", "==", vapiAssistantId)
      .limit(1)
      .get();
    if (!snapshot.empty) {
      return (snapshot.docs[0].data().uid as string | undefined) ?? null;
    }
  }

  return null;
}

export async function handleStatusUpdate(
  message: Vapi.ServerMessageStatusUpdate,
): Promise<void> {
  const call = message.call as VapiCallRef | undefined;
  if (!call?.id) return;

  const uid = await resolveUidForCall(call.id, call.assistantId);
  if (!uid) {
    console.warn(`Vapi call ${call.id}: no uid mapping, skipping status update`);
    return;
  }

  const status =
    VAPI_STATUS_MAP[message.status as string] ?? ("in-progress" as CallStatus);
  const direction = mapDirection(call);

  let contactId: string | null = null;
  if (direction === "inbound" && call.customer?.number) {
    const result = await findOrCreateContact(uid, call.customer.number);
    contactId = result.id;
  }

  const fromE164 =
    direction === "inbound"
      ? (call.customer?.number ?? "")
      : (call.phoneNumber?.number ?? "");
  const toE164 =
    direction === "inbound"
      ? (call.phoneNumber?.number ?? "")
      : (call.customer?.number ?? "");

  await upsertCall(call.id, {
    uid,
    vapiCallId: call.id,
    assistantId: call.assistantId ?? null,
    contactId,
    fromE164,
    toE164,
    direction,
    status,
    startedAt: call.startedAt ? new Date(call.startedAt) : null,
    endedAt: call.endedAt ? new Date(call.endedAt) : null,
  });
}

export async function handleTranscriptDelta(
  message: Vapi.ServerMessageTranscript,
): Promise<void> {
  // Persist only finalized segments — partials would create duplicates.
  if (message.transcriptType !== "final") return;

  const callId = (message.call as VapiCallRef | undefined)?.id;
  if (!callId || !message.transcript || !message.role) return;

  if (message.role !== "user" && message.role !== "assistant" && message.role !== "system") {
    return;
  }

  await appendTranscript(callId, {
    role: message.role,
    text: message.transcript,
    at: new Date(),
  });
}

export async function handleEndOfCallReport(
  message: Vapi.ServerMessageEndOfCallReport,
): Promise<void> {
  const call = message.call as VapiCallRef | undefined;
  if (!call?.id) return;

  const recording = (
    message.artifact as { recording?: { recordingUrl?: string; stereoRecordingUrl?: string } } | undefined
  )?.recording;
  const transcriptText =
    (message.artifact as { transcript?: string } | undefined)?.transcript ??
    null;

  const recordingUrl =
    recording?.recordingUrl ?? recording?.stereoRecordingUrl ?? null;

  const startedAt = call.startedAt ? new Date(call.startedAt) : null;
  const endedAt = call.endedAt ? new Date(call.endedAt) : null;
  const durationSec =
    startedAt && endedAt
      ? Math.round((endedAt.getTime() - startedAt.getTime()) / 1000)
      : null;

  await updateCall(call.id, {
    status: "completed",
    endedAt,
    durationSec,
    recordingUrl,
    endOfCallReport: transcriptText,
    cost: typeof call.cost === "number" ? call.cost : null,
  });
}
