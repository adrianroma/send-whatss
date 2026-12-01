import type { Metadata } from "next";
import Link from "next/link";
import { ChatWidget } from "@/components/chat-widget";
import { RobotBot } from "@/components/robot-bot";

export const metadata: Metadata = {
  title: "Agente de Documentos",
};

export default function Home() {
  return (
    <>
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#0f172a] p-4">
        <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Agente de Documentos
        </h1>
        <RobotBot />
        <Link
          href="/login"
          className="rounded-full bg-[#25d366] px-8 py-3 text-sm font-semibold text-[#0f172a] shadow-lg transition hover:brightness-110"
        >
          Login
        </Link>
      </main>
      <ChatWidget />
    </>
  );
}
