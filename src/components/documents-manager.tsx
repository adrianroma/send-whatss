"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Doc = {
  id: string;
  name: string;
  size: number;
  chunks: number;
  createdAt: string;
  originalAvailable?: boolean;
};
type UploadResult = { name: string; ok: boolean; error?: string; chunks?: number };

const card =
  "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900";
const input =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white";
const button =
  "rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60";

const kb = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export function DocumentsManager() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [loadError, setLoadError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [results, setResults] = useState<UploadResult[]>([]);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [answer, setAnswer] = useState<{ ok: boolean; text: string } | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/documents", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
      setDocs(data.documents);
      setLoadError("");
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "No se pudo cargar la lista");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data fetch
    void refresh();
  }, [refresh]);

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    const files = fileRef.current?.files;
    if (!files?.length) return;
    setUploading(true);
    setResults([]);
    const body = new FormData();
    Array.from(files).forEach((f) => body.append("files", f));
    try {
      const res = await fetch("/api/documents", { method: "POST", body });
      const data = await res.json();
      setResults(res.ok ? data.results : [{ name: "Carga", ok: false, error: data.error || `Error ${res.status}` }]);
    } catch {
      setResults([{ name: "Carga", ok: false, error: "Error de red" }]);
    }
    if (fileRef.current) fileRef.current.value = "";
    setUploading(false);
    void refresh();
  }

  async function remove(doc: Doc) {
    if (!confirm(`¿Eliminar "${doc.name}"?`)) return;
    await fetch(`/api/documents?id=${encodeURIComponent(doc.id)}`, { method: "DELETE" });
    void refresh();
  }

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    setAsking(true);
    setAnswer(null);
    try {
      const res = await fetch("/api/documents/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const data = await res.json();
      setAnswer(res.ok ? { ok: true, text: data.answer } : { ok: false, text: data.error || `Error ${res.status}` });
    } catch {
      setAnswer({ ok: false, text: "Error de red" });
    }
    setAsking(false);
  }

  return (
    <div className="space-y-4">
      <form onSubmit={upload} className={card}>
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Cargar archivos</h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          PDF, TXT, MD, CSV o JSON (máx. 4 MB cada uno). El bot de WhatsApp responderá usando estos documentos.
        </p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            ref={fileRef}
            type="file"
            multiple
            required
            accept=".pdf,.txt,.md,.csv,.json"
            className={input}
          />
          <button type="submit" disabled={uploading} className={button}>
            {uploading ? "Procesando..." : "Cargar"}
          </button>
        </div>
        {results.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm">
            {results.map((r, i) => (
              <li key={i} className={r.ok ? "text-emerald-700 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}>
                {r.ok ? `✓ ${r.name} (${r.chunks} fragmentos)` : `✗ ${r.name}: ${r.error}`}
              </li>
            ))}
          </ul>
        )}
      </form>

      <div className={card}>
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Documentos cargados</h2>
        {loadError && <p className="mt-3 text-sm text-red-600 dark:text-red-400">{loadError}</p>}
        {!loadError && docs.length === 0 && (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Aún no hay documentos.</p>
        )}
        <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
          {docs.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <div className="min-w-0">
                <p className="truncate font-medium text-slate-900 dark:text-white">{d.name}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {kb(d.size)} · {d.chunks} fragmentos · {new Date(d.createdAt).toLocaleString()}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {d.originalAvailable ? (
                  <a
                    href={`/api/documents/${encodeURIComponent(d.id)}/file`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Ver PDF
                  </a>
                ) : d.name.toLowerCase().endsWith(".pdf") ? (
                  <span className="text-xs text-slate-400" title="Vuelve a cargar el PDF para habilitar la vista previa">
                    Sin original
                  </span>
                ) : null}
                <button
                  onClick={() => remove(d)}
                  className="rounded-lg px-2 py-1 text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                >
                  Eliminar
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <form onSubmit={ask} className={card}>
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Probar una pregunta</h2>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
          <input
            required
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="¿Qué dice el documento sobre...?"
            className={input}
          />
          <button type="submit" disabled={asking} className={button}>
            {asking ? "Buscando..." : "Preguntar"}
          </button>
        </div>
        {answer && (
          <p
            className={`mt-3 whitespace-pre-wrap rounded-lg px-3 py-2 text-sm ${
              answer.ok
                ? "bg-slate-50 text-slate-800 dark:bg-slate-800 dark:text-slate-100"
                : "bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-400"
            }`}
          >
            {answer.text}
          </p>
        )}
      </form>
    </div>
  );
}
