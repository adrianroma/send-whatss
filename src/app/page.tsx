import { ChatWidget } from "@/components/chat-widget";
import { RobotBot } from "@/components/robot-bot";

export default function Home() {
  return (
    <>
      <main className="flex min-h-screen items-center justify-center bg-[#0f172a] p-4">
        <RobotBot />
      </main>
      <ChatWidget />
    </>
  );
}
