import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";
import { addDocument, ALLOWED_EXTENSIONS, deleteDocument, listDocuments, MAX_FILE_BYTES } from "@/lib/rag";

export const maxDuration = 60; // extracting + embedding a large file can take a while

async function authorized() {
  const cookieStore = await cookies();
  return Boolean(await verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value));
}

const unauthorized = () => NextResponse.json({ error: "No autorizado" }, { status: 401 });
const fail = (err: unknown, status = 500) =>
  NextResponse.json({ error: err instanceof Error ? err.message : "Error desconocido" }, { status });

export async function GET() {
  if (!(await authorized())) return unauthorized();
  try {
    return NextResponse.json({ documents: await listDocuments() });
  } catch (err) {
    return fail(err);
  }
}

export async function POST(request: Request) {
  if (!(await authorized())) return unauthorized();

  let files: File[];
  try {
    files = (await request.formData()).getAll("files").filter((f): f is File => f instanceof File);
  } catch {
    return fail("Solicitud inválida", 400);
  }
  if (!files.length) return fail("No se recibió ningún archivo", 400);

  const results: { name: string; ok: boolean; error?: string; chunks?: number }[] = [];
  for (const file of files) {
    const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      results.push({ name: file.name, ok: false, error: `Tipo no permitido (${ALLOWED_EXTENSIONS.join(", ")})` });
      continue;
    }
    if (file.size > MAX_FILE_BYTES) {
      results.push({ name: file.name, ok: false, error: "El archivo supera 4 MB" });
      continue;
    }
    try {
      const meta = await addDocument(file.name, new Uint8Array(await file.arrayBuffer()));
      results.push({ name: file.name, ok: true, chunks: meta.chunks });
    } catch (err) {
      console.error("document upload error", err);
      results.push({ name: file.name, ok: false, error: err instanceof Error ? err.message : "Error" });
    }
  }
  return NextResponse.json({ results });
}

export async function DELETE(request: Request) {
  if (!(await authorized())) return unauthorized();
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return fail("Falta el id", 400);
  try {
    const removed = await deleteDocument(id);
    return removed ? NextResponse.json({ ok: true }) : fail("Documento no encontrado", 404);
  } catch (err) {
    return fail(err);
  }
}
