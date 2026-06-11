import { SourceCard } from "@/components/chat/source-card";
import type { Source } from "@/lib/types";

/**
 * Collapsible list of the chunks cited by an answer.
 */
export function SourcesPanel({ sources }: { sources: Source[] }) {
  if (sources.length === 0) return null;

  return (
    <details className="mt-3 rounded-lg border border-edge bg-surface/50">
      <summary className="cursor-pointer select-none px-3 py-2 text-xs font-medium text-ink-dim hover:text-ink">
        {sources.length} source{sources.length > 1 ? "s" : ""}
      </summary>
      <div className="flex flex-col gap-2 px-3 pb-3">
        {sources.map((source, index) => (
          <SourceCard key={`${source.source}-${index}`} source={source} />
        ))}
      </div>
    </details>
  );
}
