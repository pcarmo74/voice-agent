import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  getVapiCall,
  formatCallDuration,
  getCallTimestamp,
  getCallerLabel,
  getCallTranscriptMessages,
  type VapiTranscriptMessage,
} from "@/lib/vapi/calls";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

function formatTimestamp(ms: number | null): string {
  if (!ms) return "—";
  return new Date(ms).toLocaleString("en-AU", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function speakerLabel(message: VapiTranscriptMessage): string {
  switch (message.role) {
    case "user":
      return "Caller";
    case "assistant":
    case "bot":
      return "Agent";
    case "tool":
    case "tool_result":
      return "Tool";
    case "system":
      return "System";
    default:
      return message.role;
  }
}

function formatSecondsFromStart(s: number | undefined): string {
  if (typeof s !== "number") return "";
  const mins = Math.floor(s / 60);
  const secs = Math.round(s % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default async function CallDetailPage({ params }: PageProps) {
  const { id } = await params;

  let call;
  let error: string | null = null;
  try {
    call = await getVapiCall(id);
  } catch (err) {
    error = err instanceof Error ? err.message : "Unknown error";
  }

  if (!error && !call) notFound();

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard/calls"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Back to calls
        </Link>
      </div>

      {error ? (
        <Card>
          <CardContent className="p-8 text-sm text-muted-foreground">
            Couldn&apos;t load call: {error}
          </CardContent>
        </Card>
      ) : !call ? null : (
        <CallDetail call={call} />
      )}
    </div>
  );
}

function CallDetail({
  call,
}: {
  call: NonNullable<Awaited<ReturnType<typeof getVapiCall>>>;
}) {
  const ts = getCallTimestamp(call);
  const messages = getCallTranscriptMessages(call);
  const recordingUrl =
    call.artifact?.recordingUrl ?? call.recordingUrl ?? null;
  const summary = call.analysis?.summary ?? call.summary ?? null;

  return (
    <>
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-2xl font-bold tracking-tight">
            {getCallerLabel(call)}
          </h2>
          <Badge variant="outline">{call.type ?? "—"}</Badge>
          <Badge variant="outline">
            {call.endedReason ?? call.status ?? "—"}
          </Badge>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {formatTimestamp(ts)} · {formatCallDuration(call)} ·{" "}
          {typeof call.cost === "number" ? `$${call.cost.toFixed(2)}` : "—"}
        </p>
      </div>

      {recordingUrl && (
        <Card>
          <CardHeader>
            <CardTitle>Recording</CardTitle>
          </CardHeader>
          <CardContent>
            <audio controls src={recordingUrl} className="w-full" />
          </CardContent>
        </Card>
      )}

      {summary && (
        <Card>
          <CardHeader>
            <CardTitle>Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm leading-relaxed">
              {summary}
            </p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Transcript</CardTitle>
        </CardHeader>
        <CardContent>
          {messages.length === 0 ? (
            <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
              No transcript available.
            </div>
          ) : (
            <ul className="space-y-3">
              {messages
                .filter(
                  (m) => m.role !== "system" && (m.message ?? "").trim() !== "",
                )
                .map((m, i) => (
                  <li
                    key={i}
                    className="flex gap-3 rounded-lg border bg-muted/20 p-3"
                  >
                    <div className="w-16 shrink-0 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      <div>{speakerLabel(m)}</div>
                      <div className="font-mono text-[10px] tracking-normal opacity-70">
                        {formatSecondsFromStart(m.secondsFromStart)}
                      </div>
                    </div>
                    <div className="flex-1 whitespace-pre-wrap text-sm leading-relaxed">
                      {m.message}
                    </div>
                  </li>
                ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}
