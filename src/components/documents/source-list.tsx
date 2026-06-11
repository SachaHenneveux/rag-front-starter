"use client";

import { useState } from "react";

interface SourceListProps {
  sources: string[];
  onDelete: (source: string) => Promise<void>;
}

export function SourceList({ sources, onDelete }: SourceListProps) {
  const [deleting, setDeleting] = useState<string | null>(null);

  if (sources.length === 0) {
    return (
      <p className="rounded-xl border border-edge bg-panel px-4 py-6 text-center text-sm text-ink-faint">
        Aucun document indexé pour le moment.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-edge overflow-hidden rounded-xl border border-edge bg-panel">
      {sources.map((source) => (
        <li
          key={source}
          className="flex items-center justify-between gap-3 px-4 py-3"
        >
          <div className="min-w-0">
            <p className="truncate text-sm">{fileName(source)}</p>
            <p className="truncate text-xs text-ink-faint">{source}</p>
          </div>
          <button
            onClick={async () => {
              setDeleting(source);
              try {
                await onDelete(source);
              } finally {
                setDeleting(null);
              }
            }}
            disabled={deleting === source}
            className="shrink-0 rounded-lg border border-edge px-3 py-1.5 text-xs text-ink-dim transition-colors hover:border-error/50 hover:text-error disabled:opacity-40"
          >
            {deleting === source ? "Suppression…" : "Supprimer"}
          </button>
        </li>
      ))}
    </ul>
  );
}

function fileName(path: string): string {
  const parts = path.split("/");
  return parts[parts.length - 1] || path;
}
