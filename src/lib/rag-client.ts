import type {
  AskResponse,
  ChatMessage,
  ConfigUpdate,
  DeleteResponse,
  FieldFilter,
  Health,
  IndexResponse,
  QueryUsage,
  RAGConfig,
  SearchResponse,
  Source,
  Stats,
} from "@/lib/types";

/**
 * One event of the `/ask/stream` and `/chat/stream` SSE protocol:
 * `sources` arrives first (so the UI can render citations immediately),
 * then incremental `delta` fragments, then a final `done` with usage.
 */
export type StreamEvent =
  | { type: "sources"; sources: Source[] }
  | { type: "delta"; text: string }
  | { type: "done"; model: string; usage: QueryUsage };

/**
 * Error raised for any non-OK API response or network failure.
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

function defaultBaseUrl(): string {
  return process.env.NEXT_PUBLIC_RAG_API_URL ?? "/api/rag";
}

function defaultApiKey(): string {
  return process.env.NEXT_PUBLIC_RAG_API_KEY ?? "";
}

/**
 * Typed client for the hennrag REST API.
 *
 * The base URL comes from `NEXT_PUBLIC_RAG_API_URL`; when unset, requests
 * go through the Next.js rewrite proxy (`/api/rag`, see next.config.ts),
 * which avoids CORS in local development.
 *
 * When `NEXT_PUBLIC_RAG_API_KEY` is set, every request includes the
 * `X-API-Key` header required by the server's optional auth layer.
 *
 * @example
 * const client = new RagClient();
 * const answer = await client.ask("What does the contract say?");
 */
export class RagClient {
  constructor(
    private readonly baseUrl: string = defaultBaseUrl(),
    private readonly apiKey: string = defaultApiKey(),
  ) {}

  /** Server liveness and version. */
  health(): Promise<Health> {
    return this.request<Health>("/health");
  }

  /**
   * Ask a single question and get a grounded, cited answer.
   *
   * @param question - The user question
   * @param filters - Optional metadata constraints on retrieval
   */
  ask(question: string, filters: FieldFilter[] = []): Promise<AskResponse> {
    return this.postJson<AskResponse>("/ask", { question, filters });
  }

  /**
   * Ask a question in the context of a conversation.
   *
   * The client owns the conversation state: pass the prior turns in
   * `history` and append the returned answer for the next call.
   *
   * @param question - The follow-up question
   * @param history - Prior conversation turns
   * @param filters - Optional metadata constraints on retrieval
   */
  chat(
    question: string,
    history: ChatMessage[] = [],
    filters: FieldFilter[] = [],
  ): Promise<AskResponse> {
    return this.postJson<AskResponse>("/chat", { question, history, filters });
  }

  /**
   * Streaming variant of `ask`: yields `sources`, then `delta` fragments,
   * then a final `done` event.
   *
   * @param question - The user question
   * @param filters - Optional metadata constraints on retrieval
   */
  askStream(
    question: string,
    filters: FieldFilter[] = [],
  ): AsyncGenerator<StreamEvent> {
    return this.streamEvents("/ask/stream", { question, filters });
  }

  /**
   * Streaming variant of `chat`: yields `sources`, then `delta` fragments,
   * then a final `done` event.
   *
   * @param question - The follow-up question
   * @param history - Prior conversation turns
   * @param filters - Optional metadata constraints on retrieval
   */
  chatStream(
    question: string,
    history: ChatMessage[] = [],
    filters: FieldFilter[] = [],
  ): AsyncGenerator<StreamEvent> {
    return this.streamEvents("/chat/stream", { question, history, filters });
  }

  /**
   * Retrieval only: the reranked chunks for a query, without generation.
   *
   * @param query - The search query
   * @param filters - Optional metadata constraints
   */
  search(query: string, filters: FieldFilter[] = []): Promise<SearchResponse> {
    return this.postJson<SearchResponse>("/search", { query, filters });
  }

  /**
   * Index a file or directory that exists on the API server.
   *
   * @param path - Server-side path to index
   */
  indexPath(path: string): Promise<IndexResponse> {
    return this.postJson<IndexResponse>("/index", { path });
  }

  /**
   * Upload one file and index it server-side.
   *
   * @param file - The document to upload (PDF, DOCX, Markdown, ...)
   */
  uploadDocument(file: File): Promise<IndexResponse> {
    const form = new FormData();
    form.append("file", file);
    return this.request<IndexResponse>("/documents", {
      method: "POST",
      body: form,
    });
  }

  /**
   * Remove every chunk indexed from a source document.
   *
   * @param source - The source path as listed by `stats()`
   */
  deleteDocument(source: string): Promise<DeleteResponse> {
    const params = new URLSearchParams({ source });
    return this.request<DeleteResponse>(`/documents?${params}`, {
      method: "DELETE",
    });
  }

  /** Index statistics: chunk count, sources, collection, models. */
  stats(): Promise<Stats> {
    return this.request<Stats>("/stats");
  }

  /** The non-secret part of the server configuration. */
  getConfig(): Promise<RAGConfig> {
    return this.request<RAGConfig>("/config");
  }

  /**
   * Update runtime-tunable settings; the indexed data is preserved.
   *
   * @param update - Only the fields to change
   */
  patchConfig(update: ConfigUpdate): Promise<RAGConfig> {
    return this.request<RAGConfig>("/config", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(update),
    });
  }

  private async *streamEvents(
    path: string,
    payload: unknown,
  ): AsyncGenerator<StreamEvent> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...this.authHeaders() },
        body: JSON.stringify(payload),
      });
    } catch {
      throw new ApiError(0, "API unreachable — is the RAG server running?");
    }
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as {
        detail?: unknown;
      } | null;
      const detail =
        typeof body?.detail === "string" ? body.detail : response.statusText;
      throw new ApiError(response.status, detail);
    }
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

  private authHeaders(): Record<string, string> {
    return this.apiKey ? { "X-API-Key": this.apiKey } : {};
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        headers: { ...this.authHeaders(), ...init?.headers },
      });
    } catch {
      throw new ApiError(0, "API unreachable — is the RAG server running?");
    }
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as {
        detail?: unknown;
      } | null;
      const detail =
        typeof body?.detail === "string" ? body.detail : response.statusText;
      throw new ApiError(response.status, detail);
    }
    return (await response.json()) as T;
  }

  private postJson<T>(path: string, payload: unknown): Promise<T> {
    return this.request<T>(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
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
    default:
      return null;
  }
}

/** Shared client instance used by the app components. */
export const ragClient = new RagClient();
