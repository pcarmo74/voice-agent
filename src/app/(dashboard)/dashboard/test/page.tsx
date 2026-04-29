"use client";

import { useEffect, useRef, useState } from "react";
import Vapi from "@vapi-ai/web";
import { Mic, MicOff, PhoneOff, Loader2, Headphones, X } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type Status = "idle" | "starting" | "connected" | "ending" | "ended" | "error";

interface TranscriptLine {
  role: "user" | "assistant";
  text: string;
  ts: number;
}

export default function TestAgentPage() {
  const publicKey = process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY;
  const assistantId = process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID;

  const vapiRef = useRef<Vapi | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<TranscriptLine[]>([]);
  const [muted, setMuted] = useState(false);
  const [agentSpeaking, setAgentSpeaking] = useState(false);
  const [demoMode, setDemoMode] = useState(false);

  // Initialise the Vapi client once on mount.
  useEffect(() => {
    if (!publicKey) return;

    const vapi = new Vapi(publicKey);
    vapiRef.current = vapi;

    vapi.on("call-start", () => {
      setStatus("connected");
      setError(null);
    });
    vapi.on("call-end", () => {
      setStatus("ended");
      setAgentSpeaking(false);
    });
    vapi.on("speech-start", () => setAgentSpeaking(true));
    vapi.on("speech-end", () => setAgentSpeaking(false));
    vapi.on("error", (err) => {
      console.error("[vapi-web] error", err);
      const message =
        (err as { errorMsg?: string; message?: string })?.errorMsg ??
        (err as { message?: string })?.message ??
        "Vapi error";
      setError(message);
      setStatus("error");
    });
    vapi.on("message", (message: unknown) => {
      const msg = message as {
        type?: string;
        role?: string;
        transcript?: string;
        transcriptType?: string;
      };
      // Only append final transcripts (not interim partials) to keep the
      // log tidy. "transcript" type with transcriptType "final" is a
      // completed turn from either side.
      if (
        msg.type === "transcript" &&
        msg.transcriptType === "final" &&
        msg.transcript &&
        (msg.role === "user" || msg.role === "assistant")
      ) {
        setTranscript((prev) => [
          ...prev,
          { role: msg.role as "user" | "assistant", text: msg.transcript!, ts: Date.now() },
        ]);
      }
    });

    return () => {
      vapi.removeAllListeners();
      // Best-effort cleanup if the user navigates away mid-call.
      vapi.stop().catch(() => {});
      vapiRef.current = null;
    };
  }, [publicKey]);

  // Auto-scroll transcript to the bottom on new lines.
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript]);

  async function handleStart() {
    if (!vapiRef.current || !assistantId) return;
    setError(null);
    setTranscript([]);
    setStatus("starting");
    try {
      await vapiRef.current.start(assistantId);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to start call";
      setError(message);
      setStatus("error");
    }
  }

  async function handleStop() {
    if (!vapiRef.current) return;
    setStatus("ending");
    try {
      await vapiRef.current.stop();
    } catch {
      // setStatus("ended") will fire from the call-end event regardless
    }
  }

  function handleToggleMute() {
    if (!vapiRef.current) return;
    const next = !muted;
    vapiRef.current.setMuted(next);
    setMuted(next);
  }

  // ─── Configuration check ──────────────────────────────────────────────────

  if (!publicKey || !assistantId) {
    return (
      <div className="space-y-6">
        <PageHeader />
        <Card>
          <CardHeader>
            <CardTitle>Configuration needed</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p>
              The in-browser voice test requires two extra env vars in{" "}
              <code className="rounded bg-muted px-1.5 py-0.5">.env.local</code>:
            </p>
            <ul className="ml-4 list-disc space-y-1">
              {!publicKey && (
                <li>
                  <code className="rounded bg-muted px-1.5 py-0.5">
                    NEXT_PUBLIC_VAPI_PUBLIC_KEY
                  </code>{" "}
                  — your Vapi <strong>public</strong> key (different from{" "}
                  <code>VAPI_API_KEY</code>). Find it at{" "}
                  <a
                    href="https://dashboard.vapi.ai/api-keys"
                    target="_blank"
                    rel="noreferrer"
                    className="underline"
                  >
                    dashboard.vapi.ai → API Keys
                  </a>
                  .
                </li>
              )}
              {!assistantId && (
                <li>
                  <code className="rounded bg-muted px-1.5 py-0.5">
                    NEXT_PUBLIC_VAPI_ASSISTANT_ID
                  </code>{" "}
                  — the assistant to call. Open your assistant in the Vapi
                  dashboard; the ID is in the URL.
                </li>
              )}
            </ul>
            <p className="text-muted-foreground">
              After adding both, restart{" "}
              <code className="rounded bg-muted px-1.5 py-0.5">pnpm dev</code>{" "}
              (env changes don&apos;t hot-reload).
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ─── Main UI ──────────────────────────────────────────────────────────────

  const isLive = status === "connected";
  const isBusy = status === "starting" || status === "ending";

  // ─── Demo mode: only the giant pulsing icon ─────────────────────────────
  if (demoMode) {
    return (
      <div className="relative flex min-h-[calc(100vh-8rem)] items-center justify-center">
        <button
          type="button"
          onClick={() => setDemoMode(false)}
          className="absolute right-0 top-0 inline-flex items-center gap-1 rounded-md border border-border bg-background/60 px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          aria-label="Exit demo mode"
        >
          <X className="h-3.5 w-3.5" /> Exit demo
        </button>
        <DemoCallButton
          status={status}
          isBusy={isBusy}
          onStart={handleStart}
          onStop={handleStop}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader demoMode={demoMode} onDemoModeChange={setDemoMode} />

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>In-browser voice call</CardTitle>
          <StatusBadge status={status} agentSpeaking={agentSpeaking} />
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex flex-col items-center gap-4 py-8">
            <CallButton
              status={status}
              isBusy={isBusy}
              onStart={handleStart}
              onStop={handleStop}
            />
            {isLive && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleToggleMute}
                disabled={isBusy}
              >
                {muted ? (
                  <>
                    <MicOff className="mr-1 h-4 w-4" /> Unmute
                  </>
                ) : (
                  <>
                    <Mic className="mr-1 h-4 w-4" /> Mute
                  </>
                )}
              </Button>
            )}
            {error && (
              <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}
          </div>

          <div className="rounded-lg border">
            <div className="border-b px-4 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Transcript
            </div>
            <div className="max-h-96 space-y-3 overflow-y-auto p-4">
              {transcript.length === 0 ? (
                <p className="text-center text-sm text-muted-foreground">
                  {isLive
                    ? "Listening… start speaking to see the transcript."
                    : "Start a call to see the live transcript."}
                </p>
              ) : (
                transcript.map((line, i) => (
                  <div
                    key={i}
                    className="flex gap-3 rounded-md border bg-muted/20 p-3"
                  >
                    <div className="w-16 shrink-0 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      {line.role === "user" ? "You" : "Agent"}
                    </div>
                    <div className="flex-1 text-sm leading-relaxed">
                      {line.text}
                    </div>
                  </div>
                ))
              )}
              <div ref={transcriptEndRef} />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>How this works</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            Talk to your booking agent right here — same agent your callers
            reach when they dial in, just without the phone call. Useful for
            trying out changes to the conversation, walking a colleague
            through how it works, or running a quick demo.
          </p>
          <p>
            Anything you book through this page lands in your calendar like a
            normal booking, and the conversation shows up under{" "}
            <strong>Calls</strong> with the full transcript and recording so
            you can review it later.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function PageHeader({
  demoMode,
  onDemoModeChange,
}: {
  demoMode?: boolean;
  onDemoModeChange?: (next: boolean) => void;
} = {}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Test Agent</h2>
        <p className="text-muted-foreground">
          Have a real conversation with your voice agent in the browser —
          useful for quick testing and demos.
        </p>
      </div>
      {onDemoModeChange && (
        <DemoModeToggle
          on={!!demoMode}
          onChange={onDemoModeChange}
        />
      )}
    </div>
  );
}

function DemoModeToggle({
  on,
  onChange,
}: {
  on: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="inline-flex shrink-0 items-center gap-2 rounded-md border border-border bg-background px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
    >
      <span
        className={cn(
          "relative inline-flex h-4 w-7 shrink-0 rounded-full transition-colors",
          on ? "bg-primary" : "bg-muted",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-3 w-3 rounded-full bg-background transition-all",
            on ? "left-3.5" : "left-0.5",
          )}
        />
      </span>
      Demo mode
    </button>
  );
}

function DemoCallButton({
  status,
  isBusy,
  onStart,
  onStop,
}: {
  status: Status;
  isBusy: boolean;
  onStart: () => void;
  onStop: () => void;
}) {
  const isLive = status === "connected";
  const isEnding = status === "ending";

  function handleClick() {
    if (isBusy) return;
    if (isLive) {
      onStop();
    } else {
      onStart();
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isBusy}
      aria-label={isLive ? "End call" : "Start call"}
      className={cn(
        "flex h-48 w-48 items-center justify-center rounded-full transition-colors duration-300 disabled:cursor-not-allowed",
        isLive &&
          "animate-call-pulse bg-green-500 text-white hover:bg-green-600",
        isEnding && "bg-red-500 text-white",
        !isLive && !isEnding && "bg-foreground/5 text-foreground hover:bg-foreground/10 dark:bg-foreground/10 dark:hover:bg-foreground/20",
      )}
    >
      {status === "starting" ? (
        <Loader2 className="h-20 w-20 animate-spin" />
      ) : isLive ? (
        <PhoneOff className="h-20 w-20" />
      ) : isEnding ? (
        <Loader2 className="h-20 w-20 animate-spin" />
      ) : (
        <Headphones className="h-20 w-20" />
      )}
    </button>
  );
}

function StatusBadge({
  status,
  agentSpeaking,
}: {
  status: Status;
  agentSpeaking: boolean;
}) {
  const label =
    status === "starting"
      ? "Connecting"
      : status === "connected"
        ? agentSpeaking
          ? "Agent speaking"
          : "Live"
        : status === "ending"
          ? "Ending"
          : status === "ended"
            ? "Call ended"
            : status === "error"
              ? "Error"
              : "Idle";
  const variant: "default" | "outline" | "destructive" =
    status === "error"
      ? "destructive"
      : status === "connected"
        ? "default"
        : "outline";

  return (
    <Badge variant={variant} className="text-xs">
      {status === "connected" && (
        <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-green-500" />
      )}
      {label}
    </Badge>
  );
}

function CallButton({
  status,
  isBusy,
  onStart,
  onStop,
}: {
  status: Status;
  isBusy: boolean;
  onStart: () => void;
  onStop: () => void;
}) {
  if (status === "connected" || status === "ending") {
    return (
      <Button
        variant="destructive"
        size="lg"
        className="h-20 w-20 rounded-full"
        onClick={onStop}
        disabled={isBusy}
        aria-label="End call"
      >
        {status === "ending" ? (
          <Loader2 className="h-8 w-8 animate-spin" />
        ) : (
          <PhoneOff className="h-8 w-8" />
        )}
      </Button>
    );
  }

  return (
    <Button
      size="lg"
      className="h-20 w-20 rounded-full"
      onClick={onStart}
      disabled={isBusy}
      aria-label="Start call"
    >
      {status === "starting" ? (
        <Loader2 className="h-8 w-8 animate-spin" />
      ) : (
        <Headphones className="h-8 w-8" />
      )}
    </Button>
  );
}
