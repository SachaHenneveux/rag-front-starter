"use client";

import type { ConversationSummary } from "@/lib/types";

interface ConversationListProps {
  conversations: ConversationSummary[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
}

export function ConversationList({
  conversations,
  activeId,
  onSelect,
  onNew,
  onDelete,
}: ConversationListProps) {
  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-edge">
      <div className="p-3">
        <button
          onClick={onNew}
          className="w-full rounded-lg border border-edge px-3 py-2 text-sm text-ink-dim transition-colors hover:bg-panel-hover hover:text-ink"
        >
          + Nouvelle conversation
        </button>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 pb-3">
        {conversations.length === 0 && (
          <p className="px-3 py-2 text-xs text-ink-faint">
            Aucune conversation
          </p>
        )}
        {conversations.map((conversation) => {
          const active = conversation.id === activeId;
          return (
            <div
              key={conversation.id}
              className={`group flex items-center gap-1 rounded-lg transition-colors ${
                active ? "bg-accent-soft" : "hover:bg-panel-hover"
              }`}
            >
              <button
                onClick={() => onSelect(conversation.id)}
                className={`min-w-0 flex-1 truncate px-3 py-2 text-left text-sm ${
                  active ? "text-ink" : "text-ink-dim"
                }`}
                title={conversation.title}
              >
                {conversation.title}
              </button>
              <button
                onClick={() => onDelete(conversation.id)}
                className="mr-1 hidden rounded p-1 text-xs text-ink-faint hover:text-error group-hover:block"
                aria-label="Supprimer la conversation"
              >
                ✕
              </button>
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
