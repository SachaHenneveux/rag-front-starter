import {
  type ApiContext,
  type StreamEvent,
  apiRequest,
  postJson,
  streamSse,
} from "@/lib/http";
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

export { ApiError } from "@/lib/http";
export type { StreamEvent } from "@/lib/http";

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
  private readonly ctx: ApiContext;

  constructor(
    baseUrl: string = defaultBaseUrl(),
    apiKey: string = defaultApiKey(),
  ) {
    this.ctx = { baseUrl, apiKey };
  }

  /** Server liveness and version. */
  health(): Promise<Health> {
    return apiRequest<Health>(this.ctx, "/health");
  }

  /**
   * Ask a single question and get a grounded, cited answer.
   *
   * @param question - The user question
   * @param filters - Optional metadata constraints on retrieval
   */
  ask(question: string, filters: FieldFilter[] = []): Promise<AskResponse> {
    return postJson<AskResponse>(this.ctx, "/ask", { question, filters });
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
    return postJson<AskResponse>(this.ctx, "/chat", {
      question,
      history,
      filters,
    });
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
    return streamSse(this.ctx, "/ask/stream", { question, filters });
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
    return streamSse(this.ctx, "/chat/stream", { question, history, filters });
  }

  /**
   * Retrieval only: the reranked chunks for a query, without generation.
   *
   * @param query - The search query
   * @param filters - Optional metadata constraints
   */
  search(query: string, filters: FieldFilter[] = []): Promise<SearchResponse> {
    return postJson<SearchResponse>(this.ctx, "/search", { query, filters });
  }

  /**
   * Index a file or directory that exists on the API server.
   *
   * @param path - Server-side path to index
   */
  indexPath(path: string): Promise<IndexResponse> {
    return postJson<IndexResponse>(this.ctx, "/index", { path });
  }

  /**
   * Upload one file and index it server-side.
   *
   * @param file - The document to upload (PDF, DOCX, Markdown, ...)
   */
  uploadDocument(file: File): Promise<IndexResponse> {
    const form = new FormData();
    form.append("file", file);
    return apiRequest<IndexResponse>(this.ctx, "/documents", {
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
    return apiRequest<DeleteResponse>(this.ctx, `/documents?${params}`, {
      method: "DELETE",
    });
  }

  /** Index statistics: chunk count, sources, collection, models. */
  stats(): Promise<Stats> {
    return apiRequest<Stats>(this.ctx, "/stats");
  }

  /** The non-secret part of the server configuration. */
  getConfig(): Promise<RAGConfig> {
    return apiRequest<RAGConfig>(this.ctx, "/config");
  }

  /**
   * Update runtime-tunable settings; the indexed data is preserved.
   *
   * @param update - Only the fields to change
   */
  patchConfig(update: ConfigUpdate): Promise<RAGConfig> {
    return postJson<RAGConfig>(this.ctx, "/config", update, "PATCH");
  }
}

/** Shared client instance used by the app components. */
export const ragClient = new RagClient();
