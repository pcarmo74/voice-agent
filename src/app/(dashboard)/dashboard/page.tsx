import Link from "next/link";
import { Phone, Calendar, MessageSquare } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { listVapiCalls, type VapiCallSummary } from "@/lib/vapi/calls";
import {
  listCalcomBookings,
  type BookingSummary,
} from "@/lib/calcom/bookings";
import { Greeting } from "./_components/greeting";
import { RecentCalls } from "./_components/recent-calls";
import { UpcomingBookings } from "./_components/upcoming-bookings";

export const dynamic = "force-dynamic";

async function safeFetch<T>(
  fn: () => Promise<T>,
): Promise<{ data: T | null; error: string | null }> {
  try {
    return { data: await fn(), error: null };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return { data: null, error: message };
  }
}

export default async function DashboardPage() {
  const sevenDaysAgo = new Date(
    Date.now() - 7 * 24 * 60 * 60 * 1000,
  ).toISOString();

  const [callsResult, bookingsResult] = await Promise.all([
    safeFetch<VapiCallSummary[]>(() =>
      listVapiCalls({ limit: 50, createdAtGt: sevenDaysAgo }),
    ),
    safeFetch<BookingSummary[]>(() =>
      listCalcomBookings({ status: "upcoming", take: 5 }),
    ),
  ]);

  const callCount = callsResult.data?.length ?? 0;
  const bookingCount = bookingsResult.data?.length ?? 0;

  return (
    <div className="space-y-8">
      <Greeting />

      <div className="grid gap-4 sm:grid-cols-3">
        <Link href="/dashboard/calls" className="block">
          <Card className="transition-colors hover:bg-muted/40">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Calls</CardTitle>
              <Phone className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {callsResult.error ? "—" : callCount}
              </div>
              <p className="text-xs text-muted-foreground">
                {callsResult.error
                  ? "Vapi not configured"
                  : callCount === 0
                    ? "No calls in the last 7 days"
                    : "Last 7 days"}
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/dashboard/bookings" className="block">
          <Card className="transition-colors hover:bg-muted/40">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">
                Upcoming bookings
              </CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {bookingsResult.error ? "—" : bookingCount}
              </div>
              <p className="text-xs text-muted-foreground">
                {bookingsResult.error
                  ? "cal.com not configured"
                  : bookingCount === 0
                    ? "Nothing on the calendar"
                    : "Next 5 from cal.com"}
              </p>
            </CardContent>
          </Card>
        </Link>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Messages</CardTitle>
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">—</div>
            <p className="text-xs text-muted-foreground">
              Twilio integration pending
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent calls</CardTitle>
          </CardHeader>
          <CardContent>
            <RecentCalls
              calls={callsResult.data}
              error={callsResult.error}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Upcoming bookings</CardTitle>
          </CardHeader>
          <CardContent>
            <UpcomingBookings
              bookings={bookingsResult.data}
              error={bookingsResult.error}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
