"use client";

import { useEffect, useRef } from "react";

import { MessageBubble, Turn } from "@/components/chat/message-bubble";
import { theme } from "@/lib/theme";

interface ChatMessagesProps {
  turns: Turn[];
  loading: boolean;
}

/**
 * Scrollable conversation: welcome screen, message bubbles and the
 * thinking indicator. Auto-scrolls to the latest message.
 */
export function ChatMessages({ turns, loading }: ChatMessagesProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns, loading]);

  return (
    <div className="flex-1 space-y-4 overflow-y-auto pb-4">
      {turns.length === 0 && !loading && (
        <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
          <p className="text-ink-dim">{theme.welcomeTitle}</p>
          <p className="text-sm text-ink-faint">{theme.welcomeSubtitle}</p>
        </div>
      )}
      {turns.map((turn, index) => (
        <MessageBubble key={index} turn={turn} />
      ))}
      {loading && (
        <div className="flex justify-start">
          <div className="rounded-2xl rounded-bl-sm border border-edge bg-panel px-4 py-3 text-sm text-ink-dim">
            <span className="animate-pulse">Réflexion…</span>
          </div>
        </div>
      )}
      <div ref={bottomRef} />
    </div>
  );
}
