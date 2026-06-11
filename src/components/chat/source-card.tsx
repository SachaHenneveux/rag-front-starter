import type { Source } from "@/lib/types";

/**
 * One cited chunk: source file, relevance score, headings and excerpt.
 */
export function SourceCard({ source }: { source: Source }) {
  return (
    <div className="rounded-md border border-edge bg-panel p-3">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="truncate text-xs font-medium text-accent">
          {shortName(source.source)}
        </span>
        <span className="shrink-0 text-xs text-ink-faint">
          score {source.score.toFixed(3)}
        </span>
      </div>
      {source.headings.length > 0 && (
        <p className="mb-1 text-xs text-ink-faint">
          {source.headings.join(" › ")}
        </p>
      )}
      <p className="line-clamp-4 text-xs leading-relaxed text-ink-dim">
        {source.text}
      </p>
    </div>
  );
}

function shortName(path: string): string {
  const parts = path.split("/");
  return parts[parts.length - 1] || path;
}
