import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";
import { answerFromDocuments } from "@/lib/rag";

export const maxDuration = 60;

export async function POST(request: Request) {
  const cookieStore = await cookies();
  if (!(await verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value))) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const { question } = (await request.json().catch(() => ({}))) as { question?: string };
  if (!question?.trim()) return NextResponse.json({ error: "Escribe una pregunta" }, { status: 400 });

  try {
    const answer = await answerFromDocuments(question.trim().slice(0, 500));
    if (answer === null) {
      return NextResponse.json({ error: "No hay documentos cargados (o falta OPENAI_API_KEY)" }, { status: 400 });
    }
    return NextResponse.json({ answer });
  } catch (err) {
    console.error("documents ask error", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Error" }, { status: 500 });
  }
}
