import "server-only";

const VAPI_API_BASE = "https://api.vapi.ai";

export interface VapiTranscriptMessage {
  role: "user" | "assistant" | "bot" | "system" | "tool" | "tool_result";
  message?: string;
  time?: number;
  endTime?: number;
  secondsFromStart?: number;
  duration?: number;
}

export interface VapiToolCallSummary {
  toolName?: string;
  toolCallId?: string;
  arguments?: unknown;
  result?: string;
  error?: string;
}

export interface VapiCallSummary {
  id: string;
  type?: string;
  status?: string;
  endedReason?: string;
  startedAt?: string;
  endedAt?: string;
  createdAt?: string;
  cost?: number;
  customer?: { number?: string; name?: string };
  phoneNumber?: { number?: string };
  assistant?: { id?: string; name?: string };
  assistantId?: string;
  transcript?: string;
  summary?: string;
  recordingUrl?: string;
  stereoRecordingUrl?: string;
  artifact?: {
    transcript?: string;
    recordingUrl?: string;
    stereoRecordingUrl?: string;
    messages?: VapiTranscriptMessage[];
  };
  messages?: VapiTranscriptMessage[];
  analysis?: {
    summary?: string;
    structuredData?: unknown;
    successEvaluation?: string;
  };
}

function getApiKey(): string {
  const apiKey = process.env.VAPI_API_KEY;
  if (!apiKey) {
    throw new Error("VAPI_API_KEY is not set. Add it to your .env.local file.");
  }
  return apiKey;
}

export interface ListCallsOptions {
  limit?: number;
  createdAtGt?: string;
  createdAtLt?: string;
}

export async function listVapiCalls(
  opts: ListCallsOptions = {},
): Promise<VapiCallSummary[]> {
  const apiKey = getApiKey();
  const params = new URLSearchParams();
  if (opts.limit) params.set("limit", String(opts.limit));
  if (opts.createdAtGt) params.set("createdAtGt", opts.createdAtGt);
  if (opts.createdAtLt) params.set("createdAtLt", opts.createdAtLt);

  const url = `${VAPI_API_BASE}/call${
    params.toString() ? `?${params.toString()}` : ""
  }`;
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${apiKey}` },
    cache: "no-store",
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(
      `vapi /call returned ${response.status}: ${text.slice(0, 500)}`,
    );
  }

  const data = (await response.json()) as VapiCallSummary[];
  return Array.isArray(data) ? data : [];
}

export async function getVapiCall(id: string): Promise<VapiCallSummary | null> {
  const apiKey = getApiKey();
  const response = await fetch(`${VAPI_API_BASE}/call/${id}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
    cache: "no-store",
  });

  if (response.status === 404) return null;
  if (!response.ok) {
    const text = await response.text();
    throw new Error(
      `vapi /call/${id} returned ${response.status}: ${text.slice(0, 500)}`,
    );
  }

  return (await response.json()) as VapiCallSummary;
}

export function formatCallDuration(call: VapiCallSummary): string {
  const start = call.startedAt ? Date.parse(call.startedAt) : null;
  const end = call.endedAt ? Date.parse(call.endedAt) : null;
  if (!start || !end || Number.isNaN(start) || Number.isNaN(end)) return "—";
  const seconds = Math.max(0, Math.round((end - start) / 1000));
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

export function getCallerLabel(call: VapiCallSummary): string {
  return (
    call.customer?.number ??
    call.customer?.name ??
    (call.type === "webCall" ? "Web call" : "—")
  );
}

export function getCallTimestamp(call: VapiCallSummary): number | null {
  const ts = call.startedAt ?? call.createdAt;
  if (!ts) return null;
  const ms = Date.parse(ts);
  return Number.isNaN(ms) ? null : ms;
}

export function getCallTranscriptMessages(
  call: VapiCallSummary,
): VapiTranscriptMessage[] {
  return call.artifact?.messages ?? call.messages ?? [];
}
