import { NextResponse } from "next/server";
import { cancelCalcomBooking } from "@/lib/calcom/bookings";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ uid: string }> },
) {
  // Middleware protects this route — unauthenticated requests redirect
  // to /login before reaching here. The user identity is in the headers
  // for any auditing we want to add later.
  const { uid } = await params;
  if (!uid) {
    return NextResponse.json({ error: "Missing booking uid" }, { status: 400 });
  }

  let body: { reason?: string } = {};
  try {
    body = (await request.json()) as { reason?: string };
  } catch {
    // empty body is fine — we'll use the default reason
  }

  try {
    const result = await cancelCalcomBooking(uid, body.reason);
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error ?? "Cancel failed" },
        { status: 502 },
      );
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error(`[bookings/cancel] uid=${uid}:`, message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
