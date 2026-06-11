"use client";

import { useEffect, useState } from "react";

import {
  NumberField,
  SelectField,
  TextAreaField,
  TextField,
  ToggleField,
} from "@/components/settings/fields";
import { ApiError, ragClient } from "@/lib/rag-client";
import type { ConfigUpdate, RAGConfig } from "@/lib/types";

const RETRIEVAL_MODES = ["hybrid", "dense", "sparse"] as const;
const QUERY_TRANSFORMS = ["none", "multi_query", "hyde"] as const;

/**
 * Full settings form: loads the server config, tracks edits and applies
 * the diff via PATCH /config.
 */
export function SettingsPanel() {
  const [config, setConfig] = useState<RAGConfig | null>(null);
  const [form, setForm] = useState<RAGConfig | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ragClient
      .getConfig()
      .then((loaded) => {
        setConfig(loaded);
        setForm(loaded);
      })
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : "Erreur inattendue"),
      );
  }, []);

  if (!form || !config) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-5">
        <h2 className="text-xl font-semibold tracking-tight">Réglages</h2>
        <p className="mt-6 text-sm text-ink-faint">
          {error ?? "Chargement de la configuration…"}
        </p>
      </div>
    );
  }

  function set<K extends keyof RAGConfig>(key: K, value: RAGConfig[K]) {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    setNotice(null);
  }

  const changes = diff(config, form);
  const dirty = Object.keys(changes).length > 0;

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const updated = await ragClient.patchConfig(changes);
      setConfig(updated);
      setForm(updated);
      setNotice("Réglages appliqués (en mémoire, non persistés dans .env).");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur inattendue");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-6 py-5 pb-10">
      <header className="flex items-center justify-between">
        <h2 className="text-xl font-semibold tracking-tight">Réglages</h2>
        <div className="flex items-center gap-2">
          {dirty && (
            <button
              onClick={() => {
                setForm(config);
                setNotice(null);
              }}
              className="rounded-lg border border-edge px-3 py-1.5 text-xs text-ink-dim transition-colors hover:bg-panel-hover hover:text-ink"
            >
              Annuler
            </button>
          )}
          <button
            onClick={save}
            disabled={!dirty || saving}
            className="rounded-lg bg-accent px-4 py-1.5 text-sm font-medium text-white transition-opacity disabled:opacity-40"
          >
            {saving ? "Application…" : "Appliquer"}
          </button>
        </div>
      </header>

      {notice && (
        <p className="rounded-lg border border-ok/40 bg-ok/10 px-3 py-2 text-sm text-ok">
          {notice}
        </p>
      )}
      {error && (
        <p className="rounded-lg border border-error/40 bg-error/10 px-3 py-2 text-sm text-error">
          {error}
        </p>
      )}

      <Section title="Génération">
        <TextField
          label="Modèle"
          value={form.generation_model}
          onChange={(value) => set("generation_model", value)}
        />
        <NumberField
          label="Tokens max"
          value={form.generation_max_tokens}
          onChange={(value) => set("generation_max_tokens", value)}
        />
        <div className="sm:col-span-2">
          <TextAreaField
            label="System prompt"
            value={form.system_prompt ?? ""}
            onChange={(value) => set("system_prompt", value || null)}
            placeholder="Laisser vide pour le prompt par défaut"
          />
        </div>
      </Section>

      <Section title="Récupération">
        <SelectField
          label="Mode"
          value={form.retrieval_mode}
          options={RETRIEVAL_MODES}
          onChange={(value) => set("retrieval_mode", value)}
        />
        <TextField
          label="Modèle de reranking"
          value={form.rerank_model}
          onChange={(value) => set("rerank_model", value)}
        />
        <NumberField
          label="Candidats récupérés"
          value={form.retrieval_candidates}
          onChange={(value) => set("retrieval_candidates", value)}
        />
        <NumberField
          label="Top K final"
          value={form.final_top_k}
          onChange={(value) => set("final_top_k", value)}
        />
        <SelectField
          label="Transformation de requête"
          value={form.query_transform}
          options={QUERY_TRANSFORMS}
          onChange={(value) => set("query_transform", value)}
        />
        {form.query_transform === "multi_query" && (
          <NumberField
            label="Nombre de requêtes"
            value={form.multi_query_count}
            onChange={(value) => set("multi_query_count", value)}
          />
        )}
      </Section>

      <Section title="Ingestion">
        <NumberField
          label="Tokens max par chunk"
          value={form.chunk_max_tokens}
          onChange={(value) => set("chunk_max_tokens", value)}
          hint="Appliqué aux prochaines indexations"
        />
        <TextField
          label="Modèle d'enrichissement"
          value={form.enrichment_model}
          onChange={(value) => set("enrichment_model", value)}
        />
        <div className="sm:col-span-2 space-y-3">
          <ToggleField
            label="Enrichissement contextuel"
            value={form.contextual_enrichment}
            onChange={(value) => set("contextual_enrichment", value)}
            hint="Ajoute un contexte LLM à chaque chunk avant embedding (plus lent, plus précis)"
          />
          <ToggleField
            label="Suivi de l'usage"
            value={form.track_usage}
            onChange={(value) => set("track_usage", value)}
            hint="Comptabilise tokens et coût estimé par requête"
          />
        </div>
      </Section>

      <Section title="Infrastructure (lecture seule)">
        <ReadOnly label="Provider de génération" value={config.generation_provider} />
        <ReadOnly label="Provider d'embedding" value={config.embedding_provider} />
        <ReadOnly
          label="Modèle d'embedding"
          value={`${config.embedding_model} (${config.embedding_dimension}d)`}
        />
        <ReadOnly label="Provider de reranking" value={config.rerank_provider} />
        <ReadOnly label="Store vectoriel" value={config.store_provider} />
        <ReadOnly label="Collection" value={config.collection_name} />
      </Section>
      <p className="text-xs text-ink-faint">
        Ces paramètres structurels se changent via les variables d&apos;environnement
        (préfixe RAG_) car ils invalideraient les vecteurs indexés.
      </p>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-edge bg-panel p-5">
      <h3 className="mb-4 text-sm font-medium text-ink-dim">{title}</h3>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function ReadOnly({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <p className="text-sm text-ink-dim">{label}</p>
      <p className="rounded-lg border border-edge bg-surface px-3 py-2 text-sm text-ink-faint">
        {value}
      </p>
    </div>
  );
}

function diff(original: RAGConfig, edited: RAGConfig): ConfigUpdate {
  const editable = [
    "generation_model",
    "generation_max_tokens",
    "system_prompt",
    "rerank_model",
    "retrieval_mode",
    "retrieval_candidates",
    "final_top_k",
    "query_transform",
    "multi_query_count",
    "chunk_max_tokens",
    "contextual_enrichment",
    "enrichment_model",
    "track_usage",
  ] as const;

  const changes: Record<string, unknown> = {};
  for (const key of editable) {
    if (original[key] !== edited[key]) changes[key] = edited[key];
  }
  return changes as ConfigUpdate;
}
