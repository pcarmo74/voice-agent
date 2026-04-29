import Link from "next/link";
import { Calendar } from "lucide-react";
import {
  formatBookingTime,
  getPrimaryAttendee,
  type BookingSummary,
} from "@/lib/calcom/bookings";

interface UpcomingBookingsProps {
  bookings: BookingSummary[] | null;
  error: string | null;
}

export function UpcomingBookings({ bookings, error }: UpcomingBookingsProps) {
  if (error) {
    return (
      <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        Couldn&apos;t load bookings: {error}
      </div>
    );
  }

  if (!bookings || bookings.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        No upcoming bookings.
      </div>
    );
  }

  return (
    <ul className="divide-y rounded-lg border">
      {bookings.slice(0, 5).map((booking) => {
        const { date, time } = formatBookingTime(booking);
        const attendee = getPrimaryAttendee(booking);
        return (
          <li key={booking.uid}>
            <Link
              href="/dashboard/bookings"
              className="flex items-center gap-4 p-4 transition-colors hover:bg-muted/50"
            >
              <Calendar className="h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="flex-1 truncate">
                <div className="truncate text-sm font-medium">
                  {attendee?.name ?? attendee?.email ?? "Guest"}
                </div>
                <div className="text-xs text-muted-foreground">
                  {date} · {time}
                </div>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
