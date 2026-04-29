import { NextResponse } from "next/server";
import { verifyVapiSignature } from "@/lib/vapi/signature";
import { extractToolCall, toolResultResponse } from "@/lib/vapi/tools";
import { getCalcomAvailability } from "@/lib/calcom/server";

export const dynamic = "force-dynamic";

interface CheckAvailabilityArgs {
  startDate?: string;
  endDate?: string;
  timeZone?: string;
  duration?: number;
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
    "[check_availability] raw payload from vapi:",
    JSON.stringify(payload).slice(0, 1500),
  );

  const call = extractToolCall<CheckAvailabilityArgs>(
    payload,
    "check_availability",
  );
  if (!call) {
    const messageType =
      (payload as { message?: { type?: string } })?.message?.type ?? "(none)";
    console.warn(
      `[check_availability] extractToolCall returned null. message.type=${messageType}`,
    );
    return NextResponse.json(
      { error: "Expected tool-calls with name=check_availability" },
      { status: 400 },
    );
  }

  const { startDate, endDate, timeZone = "UTC", duration } = call.parameters;
  console.log("[check_availability] params from vapi:", {
    startDate,
    endDate,
    timeZone,
    duration,
  });

  const today = new Date().toISOString().slice(0, 10);
  const resolvedStart =
    !startDate || startDate < today ? today : startDate;
  let resolvedEnd = endDate ?? plusDays(resolvedStart, 7);
  if (resolvedEnd < resolvedStart) {
    resolvedEnd = plusDays(resolvedStart, 7);
  }
  if (resolvedStart !== startDate || resolvedEnd !== endDate) {
    console.log("[check_availability] clamped dates:", {
      from: { startDate, endDate },
      to: { resolvedStart, resolvedEnd },
    });
  }

  try {
    const result = await getCalcomAvailability({
      startDate: resolvedStart,
      endDate: resolvedEnd,
      timeZone,
      duration,
    });

    if (!result?.data) {
      return NextResponse.json(
        toolResultResponse(call.toolCallId, call.name, {
          error: "Could not fetch availability.",
        }),
      );
    }

    return NextResponse.json(
      toolResultResponse(
        call.toolCallId,
        call.name,
        formatSlots(result.data, timeZone),
      ),
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("check-availability error:", message);
    return NextResponse.json(
      toolResultResponse(call.toolCallId, call.name, {
        error:
          "Calendar lookup failed. Apologize to the caller and offer to take their details for follow-up.",
      }),
    );
  }
}

function plusDays(isoDate: string, days: number): string {
  const d = new Date(isoDate);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function formatSlots(
  data: Record<string, Array<{ start: string }>>,
  timeZone: string,
): string {
  const dates = Object.keys(data).sort();
  const populated = dates.filter((d) => (data[d]?.length ?? 0) > 0);
  if (populated.length === 0) {
    return "No slots available in that range. Try a different week.";
  }

  const lines = [`Available slots (${timeZone}):`];
  for (const date of populated.slice(0, 7)) {
    const slots = data[date] ?? [];
    const times = slots
      .slice(0, 6)
      .map((s) => formatTime(s.start, timeZone))
      .join(", ");
    lines.push(`- ${date}: ${times}`);
  }
  return lines.join("\n");
}

function formatTime(iso: string, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
