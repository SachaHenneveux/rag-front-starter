import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { SourcesPanel } from "@/components/chat/sources-panel";
import { UsageBadge } from "@/components/chat/usage-badge";
import type { QueryUsage, Role, Source } from "@/lib/types";

export interface Turn {
  role: Role;
  content: string;
  sources?: Source[];
  usage?: QueryUsage | null;
  model?: string;
}

export function MessageBubble({ turn }: { turn: Turn }) {
  if (turn.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[80%] rounded-2xl rounded-br-sm bg-accent-soft px-4 py-2.5 text-sm leading-relaxed">
          {turn.content}
        </div>
      </div>
    );
  }

  return (
    <div className="flex justify-start">
      <div className="max-w-[85%] rounded-2xl rounded-bl-sm border border-edge bg-panel px-4 py-3 text-sm leading-relaxed">
        <div className="markdown">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>
            {turn.content}
          </ReactMarkdown>
        </div>
        <SourcesPanel sources={turn.sources ?? []} />
        <UsageBadge usage={turn.usage ?? null} model={turn.model ?? ""} />
      </div>
    </div>
  );
}
