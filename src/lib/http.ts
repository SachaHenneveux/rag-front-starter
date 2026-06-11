import type { QueryUsage, Source } from "@/lib/types";

/**
 * One event of the SSE streaming protocol shared by the RAG server and the
 * chat backend: `sources` arrives first (so the UI can render citations
 * immediately), then incremental `delta` fragments, then a final `done`
 * with usage.
 */
export type StreamEvent =
  | { type: "sources"; sources: Source[] }
  | { type: "delta"; text: string }
  | { type: "done"; model: string; usage: QueryUsage };

/**
 * Error raised for any non-OK API response, mid-stream upstream failure,
 * or network error.
 *
 * `status` is the HTTP status code (0 when the API is unreachable) and
 * `message` carries the server-provided detail when available.
 */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** Connection settings shared by all calls of one API client. */
export interface ApiContext {
  baseUrl: string;
  apiKey: string;
}

function authHeaders(ctx: ApiContext): Record<string, string> {
  return ctx.apiKey ? { "X-API-Key": ctx.apiKey } : {};
}

async function errorFromResponse(response: Response): Promise<ApiError> {
  const body = (await response.json().catch(() => null)) as {
    detail?: unknown;
  } | null;
  const detail =
    typeof body?.detail === "string" ? body.detail : response.statusText;
  return new ApiError(response.status, detail);
}

/**
 * JSON request against `ctx.baseUrl`, raising `ApiError` on any failure.
 */
export async function apiRequest<T>(
  ctx: ApiContext,
  path: string,
  init?: RequestInit,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${ctx.baseUrl}${path}`, {
      ...init,
      headers: { ...authHeaders(ctx), ...init?.headers },
    });
  } catch {
    throw new ApiError(0, "API unreachable — is the server running?");
  }
  if (!response.ok) throw await errorFromResponse(response);
  return (await response.json()) as T;
}

/** `apiRequest` with a JSON body, as POST unless overridden. */
export function postJson<T>(
  ctx: ApiContext,
  path: string,
  payload: unknown,
  method = "POST",
): Promise<T> {
  return apiRequest<T>(ctx, path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

/**
 * POST `payload` and yield the SSE events of the response.
 *
 * An `error` event from the server (upstream RAG failure mid-stream) is
 * surfaced as a thrown `ApiError`.
 */
export async function* streamSse(
  ctx: ApiContext,
  path: string,
  payload: unknown,
): AsyncGenerator<StreamEvent> {
  let response: Response;
  try {
    response = await fetch(`${ctx.baseUrl}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders(ctx) },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new ApiError(0, "API unreachable — is the server running?");
  }
  if (!response.ok) throw await errorFromResponse(response);
  if (!response.body) {
    throw new ApiError(0, "Streaming not supported by this environment");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let separator = buffer.indexOf("\n\n");
      while (separator !== -1) {
        const block = buffer.slice(0, separator);
        buffer = buffer.slice(separator + 2);
        const event = parseSseBlock(block);
        if (event) yield event;
        separator = buffer.indexOf("\n\n");
      }
    }
  } finally {
    reader.releaseLock();
  }
}

function parseSseBlock(block: string): StreamEvent | null {
  const lines = block.split("\n");
  const eventLine = lines.find((line) => line.startsWith("event: "));
  const dataLine = lines.find((line) => line.startsWith("data: "));
  if (!eventLine || !dataLine) return null;

  const name = eventLine.slice("event: ".length).trim();
  const data = JSON.parse(dataLine.slice("data: ".length)) as Record<
    string,
    unknown
  >;
  switch (name) {
    case "sources":
      return { type: "sources", sources: data.sources as Source[] };
    case "delta":
      return { type: "delta", text: data.text as string };
    case "done":
      return {
        type: "done",
        model: data.model as string,
        usage: data.usage as QueryUsage,
      };
    case "error":
      throw new ApiError(502, (data.detail as string) ?? "Upstream error");
    default:
      return null;
  }
}
