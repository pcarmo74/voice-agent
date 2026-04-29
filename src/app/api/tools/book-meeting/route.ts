import { NextResponse } from "next/server";
import { verifyVapiSignature } from "@/lib/vapi/signature";
import { extractToolCall, toolResultResponse } from "@/lib/vapi/tools";
import { createCalcomBooking } from "@/lib/calcom/server";

export const dynamic = "force-dynamic";

interface BookMeetingArgs {
  start?: string;
  name?: string;
  email?: string;
  timeZone?: string;
  notes?: string;
  phoneNumber?: string;
}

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

  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  console.log(
    "[book_meeting] raw payload from vapi:",
    JSON.stringify(payload).slice(0, 1500),
  );

  const call = extractToolCall<BookMeetingArgs>(payload, "book_meeting");
  if (!call) {
    const messageType =
      (payload as { message?: { type?: string } })?.message?.type ?? "(none)";
    console.warn(
      `[book_meeting] extractToolCall returned null. message.type=${messageType}`,
    );
    return NextResponse.json(
      { error: "Expected tool-calls with name=book_meeting" },
      { status: 400 },
    );
  }

  const { start, name, email, timeZone = "UTC", notes, phoneNumber } =
    call.parameters;
  console.log("[book_meeting] params from vapi:", {
    start,
    name,
    email,
    timeZone,
    notes,
    phoneNumber,
  });

  const missing: string[] = [];
  if (!start) missing.push("start");
  if (!name) missing.push("name");
  if (!email) missing.push("email");
  if (missing.length > 0) {
    return NextResponse.json(
      toolResultResponse(call.toolCallId, call.name, {
        error: `Missing required fields: ${missing.join(", ")}.`,
      }),
    );
  }

  const startMs = Date.parse(start!);
  if (Number.isNaN(startMs) || startMs < Date.now()) {
    console.warn("[book_meeting] rejecting past/invalid start:", start);
    return NextResponse.json(
      toolResultResponse(call.toolCallId, call.name, {
        error:
          "That slot is in the past. Call check_availability again with today's date or later, then offer the caller a real upcoming slot.",
      }),
    );
  }

  try {
    const result = await createCalcomBooking({
      start: start!,
      name: name!,
      email: email!,
      timeZone,
      notes,
      phoneNumber,
    });

    if (!result.data || result.status === "error") {
      return NextResponse.json(
        toolResultResponse(call.toolCallId, call.name, {
          error:
            result.error?.message ??
            "Booking failed. The slot may have just been taken — recommend checking availability again.",
        }),
      );
    }

    const meetingUrl = result.data.location ?? result.data.meetingUrl ?? null;

    return NextResponse.json(
      toolResultResponse(call.toolCallId, call.name, {
        success: true,
        confirmation: {
          bookingUid: result.data.uid,
          start: result.data.start,
          end: result.data.end,
          meetingUrl,
        },
        message: `Booked. Confirmation has been sent to ${email}. The meeting is at ${start} (${timeZone}).`,
      }),
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("book-meeting error:", message);
    return NextResponse.json(
      toolResultResponse(call.toolCallId, call.name, {
        error:
          "Booking system is having issues. Apologize and offer to email a confirmation later.",
      }),
    );
  }
}
