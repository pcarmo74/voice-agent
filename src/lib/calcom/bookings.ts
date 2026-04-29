import "server-only";

const CAL_API_BASE = "https://api.cal.com/v2";
const BOOKINGS_API_VERSION = "2024-08-13";

export interface CancelBookingResult {
  ok: boolean;
  error?: string;
}

export type BookingStatus =
  | "upcoming"
  | "past"
  | "cancelled"
  | "accepted"
  | "rejected"
  | "pending"
  | "rescheduled";

export interface BookingAttendee {
  name?: string;
  email?: string;
  timeZone?: string;
}

export interface BookingHost {
  id?: number;
  name?: string;
  email?: string;
  username?: string;
  timeZone?: string;
}

export interface BookingSummary {
  id: number;
  uid: string;
  title?: string;
  description?: string;
  status?: string;
  start: string;
  end: string;
  duration?: number;
  eventTypeId?: number;
  eventType?: { id?: number; slug?: string };
  meetingUrl?: string;
  location?: string;
  attendees?: BookingAttendee[];
  hosts?: BookingHost[];
  metadata?: Record<string, unknown>;
  createdAt?: string;
  updatedAt?: string;
}

interface BookingsListResponse {
  status?: string;
  data?: BookingSummary[];
  pagination?: { totalItems?: number; remainingItems?: number };
}

function getApiKey(): string {
  const apiKey = process.env.CALCOM_API_KEY;
  if (!apiKey) {
    throw new Error(
      "CALCOM_API_KEY is not set. Add it to your .env.local file.",
    );
  }
  return apiKey;
}

export interface ListBookingsOptions {
  status?: BookingStatus | BookingStatus[];
  take?: number;
  eventTypeId?: number;
}

export async function listCalcomBookings(
  opts: ListBookingsOptions = {},
): Promise<BookingSummary[]> {
  const apiKey = getApiKey();
  const params = new URLSearchParams();
  if (opts.status) {
    const statuses = Array.isArray(opts.status) ? opts.status : [opts.status];
    for (const s of statuses) params.append("status", s);
  }
  if (opts.take) params.set("take", String(opts.take));
  if (opts.eventTypeId) params.set("eventTypeId", String(opts.eventTypeId));

  const url = `${CAL_API_BASE}/bookings${
    params.toString() ? `?${params.toString()}` : ""
  }`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "cal-api-version": BOOKINGS_API_VERSION,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(
      `cal.com /bookings returned ${response.status}: ${text.slice(0, 500)}`,
    );
  }

  const json = (await response.json()) as BookingsListResponse;
  return json.data ?? [];
}

export async function cancelCalcomBooking(
  uid: string,
  cancellationReason = "Cancelled via Relay dashboard",
): Promise<CancelBookingResult> {
  const apiKey = getApiKey();
  const url = `${CAL_API_BASE}/bookings/${encodeURIComponent(uid)}/cancel`;

  console.log("[calcom] POST", url, JSON.stringify({ cancellationReason }));

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "cal-api-version": BOOKINGS_API_VERSION,
    },
    body: JSON.stringify({ cancellationReason }),
  });

  const rawText = await response.text();
  console.log(
    `[calcom] cancel <- ${response.status} (${rawText.length} bytes):`,
    rawText.slice(0, 500),
  );

  if (!response.ok) {
    let message: string | undefined;
    try {
      const parsed = JSON.parse(rawText) as { error?: { message?: string } };
      message = parsed.error?.message;
    } catch {
      // ignore parse error; fall through to status-code message
    }
    return {
      ok: false,
      error: message ?? `cal.com cancel returned ${response.status}`,
    };
  }

  return { ok: true };
}

export function getPrimaryAttendee(
  booking: BookingSummary,
): BookingAttendee | null {
  return booking.attendees?.[0] ?? null;
}

export function formatBookingTime(booking: BookingSummary, locale = "en-AU"): {
  date: string;
  time: string;
} {
  const ms = Date.parse(booking.start);
  if (Number.isNaN(ms)) return { date: "—", time: "—" };
  const d = new Date(ms);
  const date = d.toLocaleDateString(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  const time = d.toLocaleTimeString(locale, {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  return { date, time };
}
