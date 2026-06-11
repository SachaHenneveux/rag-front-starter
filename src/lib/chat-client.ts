import {
  type ApiContext,
  type StreamEvent,
  apiRequest,
  postJson,
  streamSse,
} from "@/lib/http";
import type {
  ConversationDetail,
  ConversationSummary,
  FieldFilter,
} from "@/lib/types";

function defaultBaseUrl(): string {
  return process.env.NEXT_PUBLIC_CHAT_API_URL ?? "/api/chat";
}

function defaultApiKey(): string {
  return process.env.NEXT_PUBLIC_CHAT_API_KEY ?? "";
}

/**
 * Typed client for the rag-chat-backend REST API, which persists
 * conversations and proxies questions to the RAG server with the stored
 * history.
 *
 * The base URL comes from `NEXT_PUBLIC_CHAT_API_URL`; when unset, requests
 * go through the Next.js rewrite proxy (`/api/chat`, see next.config.ts).
 * When `NEXT_PUBLIC_CHAT_API_KEY` is set, every request includes the
 * `X-API-Key` header required by the backend's optional auth layer.
 *
 * @example
 * const conversation = await chatClient.createConversation();
 * for await (const event of chatClient.sendMessageStream(conversation.id, "Hello")) { ... }
 */
export class ChatClient {
  private readonly ctx: ApiContext;

  constructor(
    baseUrl: string = defaultBaseUrl(),
    apiKey: string = defaultApiKey(),
  ) {
    this.ctx = { baseUrl, apiKey };
  }

  /** Conversations ordered by most recent activity. */
  listConversations(): Promise<ConversationSummary[]> {
    return apiRequest<ConversationSummary[]>(this.ctx, "/conversations");
  }

  /**
   * Create a conversation; without a title, the backend derives one from
   * the first question.
   *
   * @param title - Optional explicit title
   */
  createConversation(title?: string): Promise<ConversationSummary> {
    return postJson<ConversationSummary>(this.ctx, "/conversations", {
      title: title ?? null,
    });
  }

  /** One conversation with all its messages. */
  getConversation(id: string): Promise<ConversationDetail> {
    return apiRequest<ConversationDetail>(this.ctx, `/conversations/${id}`);
  }

  /**
   * Rename a conversation.
   *
   * @param id - The conversation to rename
   * @param title - The new title
   */
  renameConversation(id: string, title: string): Promise<ConversationSummary> {
    return postJson<ConversationSummary>(
      this.ctx,
      `/conversations/${id}`,
      { title },
      "PATCH",
    );
  }

  /** Delete a conversation and all its messages. */
  deleteConversation(id: string): Promise<{ deleted: string }> {
    return apiRequest<{ deleted: string }>(this.ctx, `/conversations/${id}`, {
      method: "DELETE",
    });
  }

  /**
   * Ask a question in a conversation; the backend loads the history,
   * streams the answer (`sources`, `delta` fragments, then `done`) and
   * persists the turn once complete.
   *
   * @param id - The conversation to continue
   * @param question - The user question
   * @param filters - Optional metadata constraints on retrieval
   */
  sendMessageStream(
    id: string,
    question: string,
    filters: FieldFilter[] = [],
  ): AsyncGenerator<StreamEvent> {
    return streamSse(this.ctx, `/conversations/${id}/messages/stream`, {
      question,
      filters,
    });
  }
}

/** Shared client instance used by the app components. */
export const chatClient = new ChatClient();
