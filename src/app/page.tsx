"use client";

import { FormEvent, useEffect, useState } from "react";

import { ChatMessages } from "@/components/chat/chat-messages";
import { ConversationList } from "@/components/chat/conversation-list";
import { Turn } from "@/components/chat/message-bubble";
import { chatClient } from "@/lib/chat-client";
import { ApiError } from "@/lib/http";
import type { ConversationSummary, StoredMessage } from "@/lib/types";

function toTurn(message: StoredMessage): Turn {
  return {
    role: message.role,
    content: message.content,
    sources: message.sources ?? undefined,
    model: message.model ?? undefined,
    usage: message.usage,
  };
}

export default function ChatPage() {
  const [conversations, setConversations] = useState<ConversationSummary[]>(
    [],
  );
  const [activeId, setActiveId] = useState<string | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    refreshConversations();
  }, []);

  async function refreshConversations() {
    try {
      setConversations(await chatClient.listConversations());
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Backend de chat injoignable",
      );
    }
  }

  async function selectConversation(id: string) {
    if (loading || id === activeId) return;
    setError(null);
    setActiveId(id);
    try {
      const detail = await chatClient.getConversation(id);
      setTurns(detail.messages.map(toTurn));
    } catch (err) {
      setTurns([]);
      setError(err instanceof ApiError ? err.message : "Erreur inattendue");
    }
  }

  function startNewConversation() {
    if (loading) return;
    setActiveId(null);
    setTurns([]);
    setError(null);
  }

  async function deleteConversation(id: string) {
    if (!window.confirm("Supprimer cette conversation ?")) return;
    try {
      await chatClient.deleteConversation(id);
      if (id === activeId) startNewConversation();
      await refreshConversations();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur inattendue");
    }
  }

  function patchLastTurn(patch: (turn: Turn) => Turn) {
    setTurns((prev) => [...prev.slice(0, -1), patch(prev[prev.length - 1])]);
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    const question = input.trim();
    if (!question || loading) return;

    setTurns((prev) => [...prev, { role: "user", content: question }]);
    setInput("");
    setError(null);
    setLoading(true);

    let answering = false;
    try {
      let conversationId = activeId;
      if (!conversationId) {
        const created = await chatClient.createConversation();
        conversationId = created.id;
        setActiveId(created.id);
      }
      for await (const chunk of chatClient.sendMessageStream(
        conversationId,
        question,
      )) {
        if (chunk.type === "sources") {
          setTurns((prev) => [
            ...prev,
            { role: "assistant", content: "", sources: chunk.sources },
          ]);
          answering = true;
          setLoading(false);
        } else if (chunk.type === "delta") {
          patchLastTurn((turn) => ({
            ...turn,
            content: turn.content + chunk.text,
          }));
        } else {
          patchLastTurn((turn) => ({
            ...turn,
            model: chunk.model,
            usage: chunk.usage,
          }));
        }
      }
      await refreshConversations();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur inattendue");
      if (!answering) {
        setTurns((prev) => prev.slice(0, -1));
        setInput(question);
      }
    } finally {
      setLoading(false);
    }
  }

  const activeTitle =
    conversations.find((c) => c.id === activeId)?.title ?? "Chat";

  return (
    <div className="flex h-full">
      <ConversationList
        conversations={conversations}
        activeId={activeId}
        onSelect={selectConversation}
        onNew={startNewConversation}
        onDelete={deleteConversation}
      />

      <div className="mx-auto flex h-full min-w-0 max-w-3xl flex-1 flex-col px-6">
        <header className="py-5">
          <h2 className="truncate text-xl font-semibold tracking-tight">
            {activeTitle}
          </h2>
        </header>

        <ChatMessages turns={turns} loading={loading} />

        {error && (
          <p className="mb-2 rounded-lg border border-error/40 bg-error/10 px-3 py-2 text-sm text-error">
            {error}
          </p>
        )}

        <form onSubmit={send} className="pb-6">
          <div className="flex gap-2 rounded-xl border border-edge bg-panel p-2 focus-within:border-accent/60">
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Votre question…"
              className="flex-1 bg-transparent px-2 text-sm outline-none placeholder:text-ink-faint"
              autoFocus
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-opacity disabled:opacity-40"
            >
              Envoyer
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
