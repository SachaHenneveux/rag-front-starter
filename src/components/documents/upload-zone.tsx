"use client";

import { useRef, useState } from "react";

import { ApiError, ragClient } from "@/lib/rag-client";
import type { IndexReport } from "@/lib/types";

interface UploadZoneProps {
  onIndexed: (report: IndexReport) => void;
  onError: (message: string) => void;
}

export function UploadZone({ onIndexed, onError }: UploadZoneProps) {
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [path, setPath] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function run(task: () => Promise<{ report: IndexReport }>) {
    setBusy(true);
    try {
      const { report } = await task();
      onIndexed(report);
    } catch (err) {
      onError(err instanceof ApiError ? err.message : "Erreur inattendue");
    } finally {
      setBusy(false);
    }
  }

  function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    const selected = Array.from(files);
    void run(async () => {
      let chunks = 0;
      const indexed: string[] = [];
      const failed: Record<string, string> = {};
      for (const file of selected) {
        const { report } = await ragClient.uploadDocument(file);
        chunks += report.chunks;
        indexed.push(...report.indexed);
        Object.assign(failed, report.failed);
      }
      return { report: { chunks, indexed, failed } };
    });
  }

  return (
    <div className="space-y-3">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          handleFiles(event.dataTransfer.files);
        }}
        onClick={() => fileInputRef.current?.click()}
        className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed px-6 py-10 text-center transition-colors ${
          dragging
            ? "border-accent bg-accent-soft/40"
            : "border-edge bg-panel hover:border-ink-faint"
        }`}
      >
        <p className="text-sm text-ink-dim">
          {busy
            ? "Indexation en cours…"
            : "Déposez des fichiers ici ou cliquez pour parcourir"}
        </p>
        <p className="text-xs text-ink-faint">PDF, DOCX, Markdown, HTML, …</p>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          hidden
          onChange={(event) => {
            handleFiles(event.target.files);
            event.target.value = "";
          }}
        />
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!path.trim()) return;
          void run(() => ragClient.indexPath(path.trim()));
        }}
        className="flex gap-2"
      >
        <input
          value={path}
          onChange={(event) => setPath(event.target.value)}
          placeholder="Ou un chemin côté serveur : /data/docs"
          className="flex-1 rounded-lg border border-edge bg-panel px-3 py-2 text-sm outline-none placeholder:text-ink-faint focus:border-accent/60"
        />
        <button
          type="submit"
          disabled={busy || !path.trim()}
          className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-opacity disabled:opacity-40"
        >
          Indexer
        </button>
      </form>
    </div>
  );
}
