import "server-only";

const CAL_API_BASE = "https://api.cal.com/v2";
const SLOTS_API_VERSION = "2024-09-04";
const BOOKINGS_API_VERSION = "2026-02-25";

export interface AvailabilitySlot {
  start: string;
}

export interface AvailabilityResponse {
  // Cal.com sometimes omits `status` on successful responses; data presence
  // is the reliable signal.
  status?: "success" | "error";
  data: Record<string, AvailabilitySlot[]>;
}

export interface BookingData {
  id: number;
  uid: string;
  start: string;
  end: string;
  title?: string;
  location?: string;
  meetingUrl?: string;
}

export interface BookingResponse {
  status?: "success" | "error";
  data?: BookingData;
  error?: { message?: string };
}

function getCalcomConfig(): { apiKey: string; eventTypeId: number } {
  const apiKey = process.env.CALCOM_API_KEY;
  const eventTypeId = process.env.CALCOM_EVENT_TYPE_ID;
  if (!apiKey) {
    throw new Error(
      "CALCOM_API_KEY is not set. Add it to your .env.local file.",
    );
  }
  if (!eventTypeId) {
    throw new Error(
      "CALCOM_EVENT_TYPE_ID is not set. Add the numeric event type id to your .env.local file.",
    );
  }
  return { apiKey, eventTypeId: Number(eventTypeId) };
}

export interface AvailabilityOptions {
  startDate: string;
  endDate: string;
  timeZone?: string;
  duration?: number;
}

export async function getCalcomAvailability(
  opts: AvailabilityOptions,
): Promise<AvailabilityResponse> {
  const { apiKey, eventTypeId } = getCalcomConfig();

  const params = new URLSearchParams({
    eventTypeId: String(eventTypeId),
    start: opts.startDate,
    end: opts.endDate,
  });
  if (opts.timeZone) params.set("timeZone", opts.timeZone);
  if (opts.duration) params.set("duration", String(opts.duration));

  const url = `${CAL_API_BASE}/slots?${params.toString()}`;
  console.log("[calcom] GET", url);

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "cal-api-version": SLOTS_API_VERSION,
    },
  });

  const rawText = await response.text();
  console.log(
    `[calcom] slots <- ${response.status} (${rawText.length} bytes):`,
    rawText.slice(0, 1000),
  );

  if (!response.ok) {
    throw new Error(
      `cal.com slots returned ${response.status}: ${rawText.slice(0, 500)}`,
    );
  }

  return JSON.parse(rawText) as AvailabilityResponse;
}

export interface BookingOptions {
  start: string;
  name: string;
  email: string;
  timeZone: string;
  notes?: string;
  phoneNumber?: string;
  language?: string;
}

export async function createCalcomBooking(
  opts: BookingOptions,
): Promise<BookingResponse> {
  const { apiKey, eventTypeId } = getCalcomConfig();

  const body: Record<string, unknown> = {
    start: opts.start,
    eventTypeId,
    attendee: {
      name: opts.name,
      email: opts.email,
      timeZone: opts.timeZone,
      ...(opts.phoneNumber ? { phoneNumber: opts.phoneNumber } : {}),
      ...(opts.language ? { language: opts.language } : {}),
    },
  };

  if (opts.notes) {
    body.bookingFieldsResponses = { notes: opts.notes };
    body.metadata = { notes: opts.notes.slice(0, 500) };
  }

  console.log("[calcom] POST /bookings ->", JSON.stringify(body));

  const response = await fetch(`${CAL_API_BASE}/bookings`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "cal-api-version": BOOKINGS_API_VERSION,
    },
    body: JSON.stringify(body),
  });

  const rawText = await response.text();
  console.log(
    `[calcom] bookings <- ${response.status} (${rawText.length} bytes):`,
    rawText.slice(0, 1000),
  );

  let json: BookingResponse | null = null;
  try {
    json = rawText ? (JSON.parse(rawText) as BookingResponse) : null;
  } catch {
    json = null;
  }

  if (!response.ok) {
    return {
      status: "error",
      error: {
        message:
          json?.error?.message ??
          `cal.com bookings returned ${response.status}`,
      },
    };
  }

  return json ?? { status: "error", error: { message: "Empty response" } };
}
