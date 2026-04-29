import "server-only";

interface VapiToolCall {
  id?: string;
  name?: string;
  parameters?: unknown;
  arguments?: unknown;
  function?: {
    name?: string;
    arguments?: unknown;
    parameters?: unknown;
  };
}

interface VapiToolCallsEnvelope {
  message?: {
    type?: string;
    toolCallList?: VapiToolCall[];
    toolCalls?: VapiToolCall[];
  };
}

export interface ParsedToolCall<T> {
  toolCallId: string;
  name: string;
  parameters: T;
}

/**
 * Pulls the first tool call matching `expectedName` from a Vapi tool-calls
 * payload. Returns null if the body isn't a tool-calls message or no
 * matching call is present.
 */
export function extractToolCall<T = Record<string, unknown>>(
  body: unknown,
  expectedName: string,
): ParsedToolCall<T> | null {
  const envelope = body as VapiToolCallsEnvelope;
  const message = envelope?.message;
  if (message?.type !== "tool-calls") return null;

  const list = message.toolCallList ?? message.toolCalls ?? [];
  const expected = expectedName.toLowerCase();
  const match = list.find((c) => {
    const name = c.function?.name ?? c.name;
    return typeof name === "string" && name.toLowerCase() === expected;
  });
  if (!match || !match.id) return null;

  // Newer Vapi payloads nest under `function`; older ones expose
  // `parameters` / `arguments` at the top level. Accept all shapes.
  const rawParams =
    match.function?.arguments ??
    match.function?.parameters ??
    match.parameters ??
    match.arguments ??
    {};
  const parameters =
    typeof rawParams === "string"
      ? (safeJsonParse(rawParams) as T)
      : (rawParams as T);

  return { toolCallId: match.id, name: expectedName, parameters };
}

/**
 * Builds the response Vapi expects for a tool-calls request. The `result`
 * value is sent directly to the LLM, so make it informative — short prose
 * or compact JSON works best.
 */
export function toolResultResponse(
  toolCallId: string,
  name: string,
  result: unknown,
): { results: Array<{ name: string; toolCallId: string; result: string }> } {
  return {
    results: [
      {
        name,
        toolCallId,
        result: typeof result === "string" ? result : JSON.stringify(result),
      },
    ],
  };
}

function safeJsonParse(input: string): unknown {
  try {
    return JSON.parse(input);
  } catch {
    return {};
  }
}
