import Link from "next/link";
import { Calendar, CalendarClock, ExternalLink, Video } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  listCalcomBookings,
  formatBookingTime,
  getPrimaryAttendee,
  type BookingStatus,
  type BookingSummary,
} from "@/lib/calcom/bookings";
import { listVapiCalls, type VapiCallSummary } from "@/lib/vapi/calls";
import { CancelButton } from "./_components/cancel-button";

export const dynamic = "force-dynamic";

const TABS: { value: BookingStatus; label: string }[] = [
  { value: "upcoming", label: "Upcoming" },
  { value: "past", label: "Past" },
  { value: "cancelled", label: "Cancelled" },
];

interface PageProps {
  searchParams: Promise<{ status?: string }>;
}

function isBookingStatus(s: string): s is BookingStatus {
  return TABS.some((t) => t.value === s);
}

export default async function BookingsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const status: BookingStatus =
    params.status && isBookingStatus(params.status)
      ? params.status
      : "upcoming";

  let bookings: BookingSummary[] = [];
  let bookingsError: string | null = null;
  try {
    bookings = await listCalcomBookings({ status, take: 50 });
  } catch (err) {
    bookingsError = err instanceof Error ? err.message : "Unknown error";
  }

  // Fetch recent calls in the last 30 days so we can match originating calls
  // by attendee email. Phone-booked bookings made via the agent will have an
  // attendee email + a roughly-matching call timestamp.
  let recentCalls: VapiCallSummary[] = [];
  try {
    const since = new Date(
      Date.now() - 30 * 24 * 60 * 60 * 1000,
    ).toISOString();
    recentCalls = await listVapiCalls({ limit: 200, createdAtGt: since });
  } catch {
    // non-critical — bookings still render without the call match
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Bookings</h2>
          <p className="text-muted-foreground">
            Calendar bookings created via the voice agent (and direct cal.com
            links).
          </p>
        </div>
        <Button
          variant="outline"
          render={
            <a
              href="https://app.cal.com/bookings"
              target="_blank"
              rel="noreferrer"
            />
          }
        >
          Open in cal.com <ExternalLink className="ml-1 h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="flex gap-2">
        {TABS.map((tab) => (
          <Link
            key={tab.value}
            href={{
              pathname: "/dashboard/bookings",
              query: { status: tab.value },
            }}
            className={`rounded-md border px-3 py-1.5 text-sm transition-colors ${
              status === tab.value
                ? "border-primary bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-muted"
            }`}
          >
            {tab.label}
          </Link>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            {bookings.length}{" "}
            {bookings.length === 1 ? "booking" : "bookings"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {bookingsError ? (
            <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
              Couldn&apos;t load bookings: {bookingsError}
            </div>
          ) : bookings.length === 0 ? (
            <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
              No {status} bookings.
            </div>
          ) : (
            <ul className="divide-y rounded-lg border">
              {bookings.map((booking) => (
                <BookingRow
                  key={booking.uid}
                  booking={booking}
                  recentCalls={recentCalls}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function findOriginatingCall(
  booking: BookingSummary,
  calls: VapiCallSummary[],
): VapiCallSummary | null {
  const attendee = getPrimaryAttendee(booking);
  if (!attendee?.email) return null;

  // Match calls whose transcript mentions the attendee email and which ended
  // before the booking was created. Cheap heuristic — good enough for the
  // happy path where the agent booked it during the call.
  const bookingMs = booking.createdAt
    ? Date.parse(booking.createdAt)
    : Date.parse(booking.start);
  if (Number.isNaN(bookingMs)) return null;

  const lowerEmail = attendee.email.toLowerCase();
  const candidates = calls.filter((c) => {
    const transcript = (c.artifact?.transcript ?? c.transcript ?? "")
      .toLowerCase();
    if (!transcript.includes(lowerEmail)) return false;
    const endedAt = c.endedAt ? Date.parse(c.endedAt) : null;
    if (!endedAt || Number.isNaN(endedAt)) return false;
    // call ended within 30 minutes before the booking was created
    return Math.abs(bookingMs - endedAt) < 30 * 60 * 1000;
  });

  return candidates[0] ?? null;
}

function BookingRow({
  booking,
  recentCalls,
}: {
  booking: BookingSummary;
  recentCalls: VapiCallSummary[];
}) {
  const { date, time } = formatBookingTime(booking);
  const attendee = getPrimaryAttendee(booking);
  const meetingUrl = booking.meetingUrl ?? booking.location ?? null;
  const calcomUrl = `https://app.cal.com/booking/${booking.uid}`;
  const rescheduleUrl = `https://app.cal.com/reschedule/${booking.uid}`;
  const originatingCall = findOriginatingCall(booking, recentCalls);
  const noteFromMetadata =
    typeof booking.metadata?.notes === "string"
      ? (booking.metadata.notes as string)
      : null;
  const isUpcoming =
    booking.status !== "cancelled" && Date.parse(booking.start) > Date.now();

  return (
    <li className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-[auto,1fr,auto] sm:items-center sm:gap-4">
      <Calendar className="hidden h-4 w-4 text-muted-foreground sm:block" />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
          {attendee?.name ?? attendee?.email ?? "Guest"}
          {booking.status && (
            <Badge variant="outline" className="text-xs font-normal">
              {booking.status}
            </Badge>
          )}
        </div>
        <div className="text-xs text-muted-foreground">
          {date} · {time}
          {booking.duration ? ` · ${booking.duration}m` : ""}
          {attendee?.email ? ` · ${attendee.email}` : ""}
        </div>
        {(noteFromMetadata ?? booking.description) && (
          <div className="mt-1 truncate text-xs italic text-muted-foreground">
            &ldquo;{noteFromMetadata ?? booking.description}&rdquo;
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-2 sm:justify-end">
        {originatingCall && (
          <Button
            variant="ghost"
            size="sm"
            render={<Link href={`/dashboard/calls/${originatingCall.id}`} />}
          >
            View call
          </Button>
        )}
        {meetingUrl && isUpcoming && (
          <Button
            variant="outline"
            size="sm"
            render={<a href={meetingUrl} target="_blank" rel="noreferrer" />}
          >
            <Video className="mr-1 h-3.5 w-3.5" /> Join
          </Button>
        )}
        {isUpcoming && (
          <Button
            variant="outline"
            size="sm"
            render={<a href={rescheduleUrl} target="_blank" rel="noreferrer" />}
          >
            <CalendarClock className="mr-1 h-3.5 w-3.5" /> Reschedule
          </Button>
        )}
        {isUpcoming && (
          <CancelButton
            uid={booking.uid}
            attendeeName={attendee?.name ?? attendee?.email ?? "Guest"}
            start={booking.start}
          />
        )}
        <Button
          variant="ghost"
          size="sm"
          render={<a href={calcomUrl} target="_blank" rel="noreferrer" />}
        >
          cal.com <ExternalLink className="ml-1 h-3.5 w-3.5" />
        </Button>
      </div>
    </li>
  );
}
