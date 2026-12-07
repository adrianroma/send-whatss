// Loads a flow JSON file into Redis (key "chatbot-flow"), the same place the dashboard saves it.
// The flow currently stored is backed up to configuration/ first.
//
//   node --env-file=.env.local scripts/load-flow.mjs [file]   (default: configuration/inputmodel-flow.json)
//   node --env-file=.env.local scripts/load-flow.mjs --show   (only prints what is stored)
import { readFileSync, writeFileSync } from "node:fs";
import { createClient } from "redis";

const arg = process.argv[2];
const client = createClient({
  username: process.env.REDIS_USERNAME || "default",
  password: process.env.REDIS_PASSWORD || undefined,
  socket: { host: process.env.REDIS_HOST, port: Number(process.env.REDIS_PORT) || 6379, connectTimeout: 5000 },
});
client.on("error", (e) => console.error("Redis error:", e.message));
await client.connect();

const current = await client.get("chatbot-flow");
if (arg === "--show") {
  if (!current) console.log("No hay flujo guardado en Redis");
  else {
    const f = JSON.parse(current);
    console.log(`Guardado: ${f.nodes?.length ?? 0} nodos, ${f.edges?.length ?? 0} conexiones`);
    for (const n of (f.nodes ?? []).slice(0, 10)) console.log(` - ${n.type}: ${String(n.data?.text).slice(0, 70)}`);
  }
  await client.quit();
  process.exit(0);
}

const file = arg || "configuration/inputmodel-flow.json";
const flow = JSON.parse(readFileSync(file, "utf8"));
if (!Array.isArray(flow.nodes) || !Array.isArray(flow.edges)) throw new Error("El archivo debe tener nodes y edges");

if (current) {
  const backup = `configuration/flow.backup-${Date.now()}.json`;
  writeFileSync(backup, current);
  console.log(`Respaldo del flujo actual -> ${backup}`);
}
await client.set("chatbot-flow", JSON.stringify({ nodes: flow.nodes, edges: flow.edges }));
console.log(`Flujo cargado: ${flow.nodes.length} nodos, ${flow.edges.length} conexiones`);
await client.quit();
