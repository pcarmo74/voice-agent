import { NextResponse } from "next/server";
import type { Vapi } from "@vapi-ai/server-sdk";
import { verifyVapiSignature } from "@/lib/vapi/signature";
import {
  handleEndOfCallReport,
  handleStatusUpdate,
  handleTranscriptDelta,
} from "@/lib/vapi/webhooks";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.text();

  const secret = process.env.VAPI_WEBHOOK_SECRET;
  if (!secret) {
    console.error("VAPI_WEBHOOK_SECRET is not set");
    return NextResponse.json(
      { error: "Server misconfigured" },
      { status: 500 },
    );
  }

  if (!verifyVapiSignature(body, request.headers, secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: { message?: Vapi.ServerMessageMessage };
  try {
    payload = JSON.parse(body);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const message = payload.message;
  if (!message?.type) {
    return NextResponse.json({ error: "Missing message type" }, { status: 400 });
  }

  try {
    switch (message.type) {
      case "status-update":
        await handleStatusUpdate(message);
        break;
      case "transcript":
        await handleTranscriptDelta(message);
        break;
      case "end-of-call-report":
        await handleEndOfCallReport(message);
        break;
      default:
        // Most server events are informational and need no response.
        break;
    }
  } catch (err) {
    const errMessage = err instanceof Error ? err.message : "Unknown error";
    console.error(`Error processing Vapi webhook: ${errMessage}`);
    return NextResponse.json(
      { error: "Webhook handler failed" },
      { status: 500 },
    );
  }

  return NextResponse.json({ received: true });
}
