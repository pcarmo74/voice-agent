import Link from "next/link";
import { Phone } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  listVapiCalls,
  formatCallDuration,
  getCallTimestamp,
  getCallerLabel,
  type VapiCallSummary,
} from "@/lib/vapi/calls";

export const dynamic = "force-dynamic";

const RANGE_OPTIONS = [
  { value: "1", label: "Last 24 hours" },
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
];

function formatStarted(ms: number | null): string {
  if (!ms) return "—";
  return new Date(ms).toLocaleString("en-AU", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function formatCost(cost: number | undefined): string {
  if (typeof cost !== "number") return "—";
  return `$${cost.toFixed(2)}`;
}

interface PageProps {
  searchParams: Promise<{ range?: string; type?: string }>;
}

export default async function CallsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const rangeDays = Number(params.range ?? "7");
  const typeFilter = params.type ?? "all";

  const since = new Date(
    Date.now() - rangeDays * 24 * 60 * 60 * 1000,
  ).toISOString();

  let calls: VapiCallSummary[] = [];
  let error: string | null = null;
  try {
    calls = await listVapiCalls({ limit: 100, createdAtGt: since });
  } catch (err) {
    error = err instanceof Error ? err.message : "Unknown error";
  }

  const filteredCalls = calls.filter((c) => {
    if (typeFilter === "inbound" && c.type !== "inboundPhoneCall") return false;
    if (typeFilter === "outbound" && c.type !== "outboundPhoneCall") return false;
    if (typeFilter === "web" && c.type !== "webCall") return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Calls</h2>
        <p className="text-muted-foreground">
          Inbound, outbound, and web calls handled by your voice agent.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {RANGE_OPTIONS.map((opt) => (
          <Link
            key={opt.value}
            href={{
              pathname: "/dashboard/calls",
              query: { range: opt.value, type: typeFilter },
            }}
            className={`rounded-md border px-3 py-1.5 text-sm transition-colors ${
              String(rangeDays) === opt.value
                ? "border-primary bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-muted"
            }`}
          >
            {opt.label}
          </Link>
        ))}
        <div className="ml-auto flex gap-2">
          {[
            { value: "all", label: "All" },
            { value: "inbound", label: "Inbound" },
            { value: "outbound", label: "Outbound" },
            { value: "web", label: "Web" },
          ].map((opt) => (
            <Link
              key={opt.value}
              href={{
                pathname: "/dashboard/calls",
                query: { range: String(rangeDays), type: opt.value },
              }}
              className={`rounded-md border px-3 py-1.5 text-sm transition-colors ${
                typeFilter === opt.value
                  ? "border-primary bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted"
              }`}
            >
              {opt.label}
            </Link>
          ))}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            {filteredCalls.length}{" "}
            {filteredCalls.length === 1 ? "call" : "calls"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {error ? (
            <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
              Couldn&apos;t load calls: {error}
            </div>
          ) : filteredCalls.length === 0 ? (
            <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
              No calls in this range.
            </div>
          ) : (
            <ul className="divide-y rounded-lg border">
              {filteredCalls.map((call) => {
                const ts = getCallTimestamp(call);
                return (
                  <li key={call.id}>
                    <Link
                      href={`/dashboard/calls/${call.id}`}
                      className="grid grid-cols-1 gap-2 p-4 transition-colors hover:bg-muted/50 sm:grid-cols-[auto,1fr,auto,auto,auto] sm:items-center sm:gap-4"
                    >
                      <Phone className="hidden h-4 w-4 text-muted-foreground sm:block" />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">
                          {getCallerLabel(call)}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {formatStarted(ts)}
                        </div>
                      </div>
                      <Badge variant="outline" className="text-xs font-normal">
                        {call.type ?? "—"}
                      </Badge>
                      <Badge variant="outline" className="text-xs font-normal">
                        {call.endedReason ?? call.status ?? "—"}
                      </Badge>
                      <div className="text-right text-xs tabular-nums text-muted-foreground">
                        <div>{formatCallDuration(call)}</div>
                        <div>{formatCost(call.cost)}</div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
