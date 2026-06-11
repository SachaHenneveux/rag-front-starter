"use client";

import { FormEvent, useState } from "react";

import { ChatMessages } from "@/components/chat/chat-messages";
import { Turn } from "@/components/chat/message-bubble";
import { ApiError, ragClient } from "@/lib/rag-client";
import type { ChatMessage } from "@/lib/types";

export default function ChatPage() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function patchLastTurn(patch: (turn: Turn) => Turn) {
    setTurns((prev) => [...prev.slice(0, -1), patch(prev[prev.length - 1])]);
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    const question = input.trim();
    if (!question || loading) return;

    const history: ChatMessage[] = turns.map(({ role, content }) => ({
      role,
      content,
    }));
    setTurns((prev) => [...prev, { role: "user", content: question }]);
    setInput("");
    setError(null);
    setLoading(true);

    let answering = false;
    try {
      for await (const chunk of ragClient.chatStream(question, history)) {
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

  return (
    <div className="mx-auto flex h-full max-w-3xl flex-col px-6">
      <header className="flex items-center justify-between py-5">
        <h2 className="text-xl font-semibold tracking-tight">Chat</h2>
        {turns.length > 0 && (
          <button
            onClick={() => setTurns([])}
            className="rounded-lg border border-edge px-3 py-1.5 text-xs text-ink-dim transition-colors hover:bg-panel-hover hover:text-ink"
          >
            Nouvelle conversation
          </button>
        )}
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
  );
}
