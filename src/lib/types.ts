// Request/response types mirroring the API's pydantic schemas.
// Source of truth: src/hennrag/api/schemas.py (and hennrag/models.py) in the
// library repository — keep both in sync when the API changes.

export type Role = "user" | "assistant";

export interface ChatMessage {
  role: Role;
  content: string;
}

export interface FieldFilter {
  field: string;
  equals?: string | number | boolean;
  any_of?: (string | number | boolean)[];
  gte?: number | string;
  lte?: number | string;
}

export interface Source {
  text: string;
  source: string;
  headings: string[];
  metadata: Record<string, unknown>;
  score: number;
}

export interface TokenUsage {
  input_tokens: number;
  output_tokens: number;
}

export interface StageUsage {
  stage: string;
  model: string;
  usage: TokenUsage;
}

export interface QueryUsage {
  stages: StageUsage[];
  estimated_cost: number | null;
}

export interface AskResponse {
  text: string;
  model: string;
  sources: Source[];
  usage: QueryUsage | null;
}

export interface SearchResponse {
  results: Source[];
}

export interface IndexReport {
  chunks: number;
  indexed: string[];
  failed: Record<string, string>;
}

export interface IndexResponse {
  report: IndexReport;
}

export interface Stats {
  chunks: number;
  sources: string[];
  collection: string;
  store: string;
  embedding_model: string;
  generation_model: string;
}

export interface Health {
  status: string;
  version: string;
}

export interface DeleteResponse {
  deleted: string;
}

// Chat backend (rag-chat-backend) types.
// Source of truth: src/ragchat/schemas.py in the backend repository.

export interface ConversationSummary {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface StoredMessage {
  id: number;
  role: Role;
  content: string;
  sources: Source[] | null;
  model: string | null;
  usage: QueryUsage | null;
  created_at: string;
}

export interface ConversationDetail extends ConversationSummary {
  messages: StoredMessage[];
}

export type RetrievalMode = "hybrid" | "dense" | "sparse";
export type QueryTransform = "none" | "multi_query" | "hyde";

export interface RAGConfig {
  generation_provider: string;
  generation_model: string;
  generation_max_tokens: number;
  system_prompt: string | null;
  embedding_provider: string;
  embedding_model: string;
  embedding_dimension: number;
  rerank_provider: string;
  rerank_model: string;
  store_provider: string;
  collection_name: string;
  retrieval_mode: RetrievalMode;
  retrieval_candidates: number;
  final_top_k: number;
  query_transform: QueryTransform;
  multi_query_count: number;
  chunk_max_tokens: number;
  contextual_enrichment: boolean;
  enrichment_model: string;
  track_usage: boolean;
}

export interface ConfigUpdate {
  generation_model?: string;
  generation_max_tokens?: number;
  system_prompt?: string | null;
  rerank_model?: string;
  retrieval_mode?: RetrievalMode;
  retrieval_candidates?: number;
  final_top_k?: number;
  query_transform?: QueryTransform;
  multi_query_count?: number;
  chunk_max_tokens?: number;
  contextual_enrichment?: boolean;
  enrichment_model?: string;
  track_usage?: boolean;
}
