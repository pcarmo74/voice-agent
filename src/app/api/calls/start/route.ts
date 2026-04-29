import { NextResponse } from "next/server";
import type { Vapi } from "@vapi-ai/server-sdk";
import { getVapiServer } from "@/lib/vapi/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { upsertCall } from "@/lib/firestore/calls.admin";
import { findOrCreateContact } from "@/lib/firestore/contacts.admin";
import type { AssistantDoc, PhoneNumberDoc } from "@/types";

export const dynamic = "force-dynamic";

interface StartCallBody {
  assistantId: string;
  toE164: string;
  contactId?: string;
  phoneNumberId?: string;
}

export async function POST(request: Request) {
  const uid = request.headers.get("x-user-uid");
  if (!uid) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: StartCallBody;
  try {
    body = (await request.json()) as StartCallBody;
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  if (!body.assistantId || !body.toE164) {
    return NextResponse.json(
      { error: "assistantId and toE164 are required" },
      { status: 400 },
    );
  }

  const db = getAdminDb();

  const assistantSnap = await db
    .collection("assistants")
    .doc(body.assistantId)
    .get();
  if (!assistantSnap.exists) {
    return NextResponse.json({ error: "Assistant not found" }, { status: 404 });
  }
  const assistant = assistantSnap.data() as AssistantDoc;
  if (assistant.uid !== uid) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let phoneNumberId = body.phoneNumberId;
  if (!phoneNumberId) {
    const userSnap = await db.collection("users").doc(uid).get();
    phoneNumberId =
      (userSnap.data()?.defaultPhoneNumberId as string | undefined) ?? undefined;
  }
  if (!phoneNumberId) {
    return NextResponse.json(
      { error: "No phoneNumberId provided and no defaultPhoneNumberId set" },
      { status: 400 },
    );
  }

  const phoneSnap = await db
    .collection("phoneNumbers")
    .doc(phoneNumberId)
    .get();
  if (!phoneSnap.exists) {
    return NextResponse.json(
      { error: "Phone number not found" },
      { status: 404 },
    );
  }
  const phoneNumber = phoneSnap.data() as PhoneNumberDoc;
  if (phoneNumber.uid !== uid) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let contactId: string | null = body.contactId ?? null;
  if (!contactId) {
    const result = await findOrCreateContact(uid, body.toE164);
    contactId = result.id;
  }

  const vapi = getVapiServer();
  let response: Vapi.Call | Vapi.CallBatchResponse;
  try {
    response = await vapi.calls.create({
      phoneNumberId: phoneNumber.vapiPhoneNumberId,
      customer: { number: body.toE164 },
      assistantId: assistant.vapiAssistantId,
    });
  } catch (err) {
    const errMessage = err instanceof Error ? err.message : "Unknown error";
    console.error(`Vapi calls.create failed: ${errMessage}`);
    return NextResponse.json(
      { error: "Failed to place call via Vapi" },
      { status: 502 },
    );
  }

  const vapiCallId = "id" in response ? response.id : null;
  if (!vapiCallId) {
    return NextResponse.json(
      { error: "Vapi did not return a call id (batch response not supported)" },
      { status: 502 },
    );
  }

  await upsertCall(vapiCallId, {
    uid,
    vapiCallId,
    assistantId: body.assistantId,
    contactId,
    fromE164: phoneNumber.e164,
    toE164: body.toE164,
    direction: "outbound",
    status: "queued",
    startedAt: null,
    endedAt: null,
    durationSec: null,
    recordingUrl: null,
    transcript: [],
    endOfCallReport: null,
    cost: null,
  });

  return NextResponse.json({ callId: vapiCallId });
}
