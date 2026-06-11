import type {
  AskResponse,
  ChatMessage,
  ConfigUpdate,
  DeleteResponse,
  FieldFilter,
  Health,
  IndexResponse,
  RAGConfig,
  SearchResponse,
  Stats,
} from "@/lib/types";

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

/**
 * Typed client for the hennrag REST API.
 *
 * The base URL comes from `NEXT_PUBLIC_RAG_API_URL`; when unset, requests
 * go through the Next.js rewrite proxy (`/api/rag`, see next.config.ts),
 * which avoids CORS in local development.
 *
 * @example
 * const client = new RagClient();
 * const answer = await client.ask("What does the contract say?");
 */
export class RagClient {
  constructor(private readonly baseUrl: string = defaultBaseUrl()) {}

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

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, init);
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

/** Shared client instance used by the app components. */
export const ragClient = new RagClient();
