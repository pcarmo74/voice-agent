import Link from "next/link";
import { Phone } from "lucide-react";
import {
  formatCallDuration,
  getCallTimestamp,
  getCallerLabel,
  type VapiCallSummary,
} from "@/lib/vapi/calls";
import { Badge } from "@/components/ui/badge";

interface RecentCallsProps {
  calls: VapiCallSummary[] | null;
  error: string | null;
}

function formatRelative(ms: number): string {
  const diff = Date.now() - ms;
  const mins = Math.round(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return `${days}d ago`;
}

export function RecentCalls({ calls, error }: RecentCallsProps) {
  if (error) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        Couldn&apos;t load recent calls: {error}
      </div>
    );
  }

  if (!calls || calls.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        Once your voice agent takes a call, it&apos;ll appear here.
      </div>
    );
  }

  return (
    <ul className="divide-y rounded-lg border">
      {calls.slice(0, 5).map((call) => {
        const ts = getCallTimestamp(call);
        const ended = call.endedReason ?? call.status ?? "—";
        return (
          <li key={call.id}>
            <Link
              href={`/dashboard/calls/${call.id}`}
              className="flex items-center gap-4 p-4 transition-colors hover:bg-muted/50"
            >
              <Phone className="h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="flex-1 truncate">
                <div className="flex items-center gap-2 truncate text-sm font-medium">
                  {getCallerLabel(call)}
                  <Badge variant="outline" className="text-xs font-normal">
                    {ended}
                  </Badge>
                </div>
                <div className="text-xs text-muted-foreground">
                  {ts ? formatRelative(ts) : "—"} ·{" "}
                  {formatCallDuration(call)}
                </div>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
