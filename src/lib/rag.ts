import { randomUUID } from "node:crypto";
import OpenAI from "openai";
import { extractText, getDocumentProxy } from "unpdf";
import { AI_MODEL, getAiClient } from "@/lib/openai";
import { getRedis, getRedisConfig } from "@/lib/redis";
import type { ChatTurn } from "@/lib/flow-engine";

// RAG over uploaded documents:
//   upload -> extract text -> chunk -> embed (OpenAI) -> store in Redis
//   question -> embed -> cosine search over chunks -> answer with the OpenAI chat model
// Vectors are scored in JS (no RediSearch module needed), which is plenty for a few hundred chunks.

const DOCS_KEY = "rag:docs"; // hash: docId -> DocumentMeta (JSON)
const CHUNKS_KEY = "rag:chunks"; // hash: `${docId}:${n}` -> { t: text, e: base64 float32 }
const FILES_KEY = "rag:files"; // hash: docId -> original PDF (base64)
const EMBEDDING_MODEL = process.env.OPENAI_EMBEDDING_MODEL || "text-embedding-3-small";
const EMBEDDING_DIMS = 512;
const CHUNK_SIZE = 1000;
const CHUNK_OVERLAP = 150;
const TOP_K = 5;

export const ALLOWED_EXTENSIONS = [".pdf", ".txt", ".md", ".csv", ".json"];
export const MAX_FILE_BYTES = 4 * 1024 * 1024; // Vercel functions accept ~4.5 MB bodies

export type DocumentMeta = {
  id: string;
  name: string;
  size: number;
  chunks: number;
  createdAt: string;
  originalAvailable?: boolean;
};

let embedClient: OpenAI | null = null;
function getEmbedClient() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY no está configurada (se usa para los embeddings)");
  return (embedClient ??= new OpenAI({ apiKey }));
}

function requireRedis() {
  if (!getRedisConfig().configured) throw new Error("REDIS_HOST no está configurado");
  return getRedis();
}

// ─── Text extraction & chunking ────────────────────────────────────────────

export async function extractFileText(name: string, data: Uint8Array): Promise<string> {
  if (name.toLowerCase().endsWith(".pdf")) {
    const pdf = await getDocumentProxy(data);
    const { text } = await extractText(pdf, { mergePages: true });
    return text;
  }
  return new TextDecoder("utf-8").decode(data);
}

export function chunkText(raw: string): string[] {
  const text = raw.replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  const chunks: string[] = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + CHUNK_SIZE, text.length);
    if (end < text.length) {
      // Prefer to cut at a paragraph/sentence/space boundary in the last 200 chars.
      const window = text.slice(end - 200, end);
      const cut = Math.max(window.lastIndexOf("\n"), window.lastIndexOf(". "), window.lastIndexOf(" "));
      if (cut > 0) end = end - 200 + cut + 1;
    }
    const piece = text.slice(start, end).trim();
    if (piece) chunks.push(piece);
    if (end >= text.length) break;
    start = Math.max(end - CHUNK_OVERLAP, start + 1);
  }
  return chunks;
}

// ─── Embeddings ────────────────────────────────────────────────────────────

async function embed(texts: string[]): Promise<Float32Array[]> {
  const out: Float32Array[] = [];
  for (let i = 0; i < texts.length; i += 64) {
    const res = await getEmbedClient().embeddings.create({
      model: EMBEDDING_MODEL,
      input: texts.slice(i, i + 64),
      dimensions: EMBEDDING_DIMS,
    });
    for (const d of res.data) out.push(Float32Array.from(d.embedding));
  }
  return out;
}

const encode = (v: Float32Array) => Buffer.from(v.buffer, v.byteOffset, v.byteLength).toString("base64");
function decode(b64: string) {
  const buf = Buffer.from(b64, "base64");
  return new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
}
function dot(a: Float32Array, b: Float32Array) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i]; // OpenAI vectors are unit length => cosine
  return s;
}

// ─── Store ─────────────────────────────────────────────────────────────────

export async function addDocument(name: string, data: Uint8Array): Promise<DocumentMeta> {
  const text = await extractFileText(name, data);
  const chunks = chunkText(text);
  if (!chunks.length) throw new Error("No se encontró texto en el archivo (¿PDF escaneado?)");

  const vectors = await embed(chunks);
  const redis = await requireRedis();
  const meta: DocumentMeta = {
    id: randomUUID(),
    name,
    size: data.byteLength,
    chunks: chunks.length,
    createdAt: new Date().toISOString(),
    originalAvailable: name.toLowerCase().endsWith(".pdf"),
  };

  const entries: Record<string, string> = {};
  chunks.forEach((t, i) => (entries[`${meta.id}:${i}`] = JSON.stringify({ t, e: encode(vectors[i]) })));
  await redis.hSet(CHUNKS_KEY, entries);
  if (meta.originalAvailable) {
    await redis.hSet(FILES_KEY, meta.id, Buffer.from(data).toString("base64"));
  }
  await redis.hSet(DOCS_KEY, meta.id, JSON.stringify(meta));
  return meta;
}

export async function listDocuments(): Promise<DocumentMeta[]> {
  const all = await (await requireRedis()).hGetAll(DOCS_KEY);
  return Object.values(all)
    .map((v) => JSON.parse(v) as DocumentMeta)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getPdfDocument(id: string) {
  const redis = await requireRedis();
  const [rawMeta, encodedFile] = await Promise.all([
    redis.hGet(DOCS_KEY, id),
    redis.hGet(FILES_KEY, id),
  ]);
  if (!rawMeta || !encodedFile) return null;

  const meta = JSON.parse(rawMeta) as DocumentMeta;
  if (!meta.name.toLowerCase().endsWith(".pdf")) return null;
  return { name: meta.name, data: Buffer.from(encodedFile, "base64") };
}

export async function deleteDocument(id: string): Promise<boolean> {
  const redis = await requireRedis();
  const raw = await redis.hGet(DOCS_KEY, id);
  if (!raw) return false;
  const meta = JSON.parse(raw) as DocumentMeta;
  const fields = Array.from({ length: meta.chunks }, (_, i) => `${id}:${i}`);
  if (fields.length) await redis.hDel(CHUNKS_KEY, fields);
  await redis.hDel(FILES_KEY, id);
  await redis.hDel(DOCS_KEY, id);
  return true;
}

export async function hasDocuments(): Promise<boolean> {
  if (!getRedisConfig().configured || !process.env.OPENAI_API_KEY) return false;
  try {
    return (await (await getRedis()).hLen(DOCS_KEY)) > 0;
  } catch {
    return false;
  }
}

// ─── Retrieval + answer ────────────────────────────────────────────────────

export async function searchDocuments(query: string, topK = TOP_K) {
  const redis = await requireRedis();
  const [qv] = await embed([query]);
  const [chunkRows, docRows] = await Promise.all([redis.hGetAll(CHUNKS_KEY), redis.hGetAll(DOCS_KEY)]);
  const names = new Map(Object.entries(docRows).map(([id, v]) => [id, (JSON.parse(v) as DocumentMeta).name]));

  return Object.entries(chunkRows)
    .map(([field, v]) => {
      const { t, e } = JSON.parse(v) as { t: string; e: string };
      return { text: t, source: names.get(field.split(":")[0]) ?? "?", score: dot(qv, decode(e)) };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

const SYSTEM_PROMPT = `Eres un asistente que responde por WhatsApp en español, de forma breve y clara.
Responde ÚNICAMENTE con la información de los fragmentos de documentos proporcionados.
Si la respuesta no está en los fragmentos, dilo con amabilidad y no inventes datos.`;

/** Answers a question from the uploaded documents. Returns null when no documents are loaded. */
export async function answerFromDocuments(question: string, history: ChatTurn[] = []): Promise<string | null> {
  if (!(await hasDocuments())) return null;

  const hits = await searchDocuments(question);
  const context = hits.map((h, i) => `[${i + 1}] (${h.source})\n${h.text}`).join("\n\n---\n\n");
  const convo = history
    .slice(-6)
    .map((t) => `${t.role === "user" ? "Usuario" : "Bot"}: ${t.text}`)
    .join("\n");

  const res = await getAiClient().chat.completions.create({
    model: AI_MODEL,
    temperature: 0.2,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: `Fragmentos de documentos:\n${context}\n\n${convo ? `Conversación reciente:\n${convo}\n\n` : ""}Pregunta: ${question}`,
      },
    ],
  });
  return res.choices[0]?.message?.content?.trim() || null;
}
