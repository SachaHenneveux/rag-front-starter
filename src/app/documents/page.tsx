"use client";

import { useCallback, useEffect, useState } from "react";

import { SourceList } from "@/components/documents/source-list";
import { UploadZone } from "@/components/documents/upload-zone";
import { ApiError, ragClient } from "@/lib/rag-client";
import type { IndexReport, Stats } from "@/lib/types";

export default function DocumentsPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setStats(await ragClient.stats());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur inattendue");
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  function handleIndexed(report: IndexReport) {
    setError(null);
    const failures = Object.entries(report.failed);
    if (failures.length > 0) {
      setError(
        failures.map(([file, reason]) => `${file} : ${reason}`).join(" — "),
      );
    }
    setNotice(
      report.indexed.length > 0
        ? `${report.indexed.length} fichier(s) indexé(s), ${report.chunks} chunks.`
        : null,
    );
    void refresh();
  }

  async function handleDelete(source: string) {
    setError(null);
    setNotice(null);
    try {
      await ragClient.deleteDocument(source);
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur inattendue");
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-6 py-5">
      <header className="flex items-center justify-between">
        <h2 className="text-xl font-semibold tracking-tight">Documents</h2>
        {stats && (
          <p className="text-sm text-ink-faint">
            {stats.chunks.toLocaleString("fr-FR")} chunks · collection «{" "}
            {stats.collection} » · {stats.store}
          </p>
        )}
      </header>

      <UploadZone
        onIndexed={handleIndexed}
        onError={(message) => {
          setNotice(null);
          setError(message);
        }}
      />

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

      <section className="space-y-2">
        <h3 className="text-sm font-medium text-ink-dim">
          Sources indexées {stats ? `(${stats.sources.length})` : ""}
        </h3>
        <SourceList sources={stats?.sources ?? []} onDelete={handleDelete} />
      </section>
    </div>
  );
}
