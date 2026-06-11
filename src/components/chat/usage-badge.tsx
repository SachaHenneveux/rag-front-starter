import type { QueryUsage } from "@/lib/types";

export function UsageBadge({
  usage,
  model,
}: {
  usage: QueryUsage | null;
  model: string;
}) {
  if (!usage) return null;

  const input = usage.stages.reduce((sum, s) => sum + s.usage.input_tokens, 0);
  const output = usage.stages.reduce(
    (sum, s) => sum + s.usage.output_tokens,
    0,
  );

  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-faint">
      <span>{model}</span>
      <span>
        {input.toLocaleString("fr-FR")} tokens in ·{" "}
        {output.toLocaleString("fr-FR")} out
      </span>
      {usage.estimated_cost !== null && (
        <span>~${usage.estimated_cost.toFixed(4)}</span>
      )}
    </div>
  );
}
