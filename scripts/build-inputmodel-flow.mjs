// Builds configuration/inputmodel-flow.json: the AARCO insurance agent (from inputModel.ts)
// expressed as a flow for this app's flow engine.
//
//   node scripts/build-inputmodel-flow.mjs
//
// Variables used by the flow: {nombre} {contrato} {ubicacion} {consulta}
// "Documents (RAG)" actions answer from the files loaded in dashboard > Documents.
import { writeFileSync } from "node:fs";

const nodes = [];
const edges = [];
const N = (id, type, x, y, text = "", extra = {}) => nodes.push({ id, type, position: { x, y }, data: { text, ...extra } });
const E = (source, target, sourceHandle) =>
  edges.push({
    id: `e_${source}_${target}${sourceHandle ? "_" + sourceHandle : ""}`,
    source,
    target,
    ...(sourceHandle ? { sourceHandle } : {}),
  });
const rag = (target) => ({ actionType: "rag", target });

// ── Identification ────────────────────────────────────────────────
N("start", "start", 600, 0);
N("req_hello", "userRequest", 300, 140, "Primer mensaje del usuario: un saludo, una pregunta o su nombre completo");
N("req_clear", "userRequest", 900, 140, "El usuario escribe 'limpiar' o pide reiniciar la conversación");
E("start", "req_hello");
E("start", "req_clear");

N(
  "det_name",
  "determine",
  300,
  290,
  "Responde Sí si el mensaje del usuario es un nombre completo de persona (nombre y apellido). Responde No en cualquier otro caso (saludo, pregunta, un solo nombre)."
);
E("req_hello", "det_name");

N("ask_name", "botRequest", 0, 440, "👋 Soy su asistente AARCO. Por favor, proporciona tu nombre completo para continuar.");
N("res_name", "userResponse", 0, 590, "El usuario escribe su nombre completo");
E("det_name", "ask_name", "no");
E("ask_name", "res_name");
E("res_name", "det_name");

N(
  "find",
  "action",
  600,
  440,
  "[buscar_contrato]\n{nombre} = {input}\nBuscar el contrato del usuario en los documentos",
  rag(
    "Busca el contrato a nombre de {nombre}. Indica número de contratante, nombre, plan, fecha de inicio, fecha de vencimiento, cobertura, servicios y condiciones. Si no existe un contrato de esa persona responde únicamente NO_ENCONTRADO."
  )
);
E("det_name", "find", "yes");

N(
  "det_found",
  "determine",
  600,
  600,
  "Responde Sí si los datos obtenidos describen un contrato encontrado para el usuario. Responde No si indican NO_ENCONTRADO, que no hay información o un error."
);
E("find", "det_found");

N(
  "not_found",
  "botResponse",
  300,
  760,
  "No encontré un contrato a nombre de {nombre}. Verifica que sea tu nombre completo tal como aparece en tu póliza."
);
E("det_found", "not_found", "no");
E("not_found", "ask_name");

N("found", "botResponse", 900, 760, "{contrato} = {data}\n✅ Encontré su contrato, {nombre}.");
E("det_found", "found", "yes");

// ── Menu ──────────────────────────────────────────────────────────
N(
  "menu",
  "botRequest",
  900,
  910,
  "Elige una opción (escribe el número o tu pregunta):\n1. Fecha de inicio del seguro ⭐\n2. Fecha de vencimiento del seguro 🛑\n3. Tipo de plan del seguro 📝\n4. Cobertura del seguro ☂️\n5. Condiciones del contrato 🎯\n6. Descargar póliza 📃\n7. Hospitales y clínicas disponibles 🏨\n8. Consulta específica de tu contrato 👀\nEscribe «limpiar» para reiniciar."
);
E("found", "menu");

N("more", "botResponse", 900, 1640, "¿Puedo ayudarte con algo más?");
E("more", "menu");

// Options 1-5: option -> rag action -> answer -> "more"
const simple = [
  ["1", "Opción 1: fecha de inicio del seguro (el usuario escribe 1 o pregunta cuándo inicia)", "Contrato de {nombre}: ¿cuál es la fecha de inicio del seguro? Responde en una frase."],
  ["2", "Opción 2: fecha de vencimiento del seguro (el usuario escribe 2 o pregunta cuándo vence)", "Contrato de {nombre}: ¿cuál es la fecha de vencimiento del seguro? Responde en una frase."],
  ["3", "Opción 3: tipo de plan del seguro (el usuario escribe 3 o pregunta qué plan tiene)", "Contrato de {nombre}: ¿cuál es el tipo de plan del seguro? Responde breve."],
  ["4", "Opción 4: cobertura del seguro (el usuario escribe 4 o pregunta qué cubre)", "Contrato de {nombre}: ¿qué cobertura tiene el seguro? Responde breve y con viñetas."],
  ["5", "Opción 5: condiciones del contrato (el usuario escribe 5 o pregunta por las condiciones)", "Contrato de {nombre}: lista las condiciones del contrato con viñetas."],
];
const Y = 1060;
let x = 0;
for (const [k, text, q] of simple) {
  N(`opt${k}`, "userResponse", x, Y, text);
  N(`act${k}`, "action", x, Y + 160, `[consulta_${k}]\nConsultar el contrato`, rag(q));
  N(`out${k}`, "botResponse", x, Y + 340, "{data}");
  E("menu", `opt${k}`);
  E(`opt${k}`, `act${k}`);
  E(`act${k}`, `out${k}`);
  E(`out${k}`, "more");
  x += 300;
}

// Option 6: download policy. The bot only sends text here, so it sends a summary instead of the PDF.
N("opt6", "userResponse", 1500, Y, "Opción 6: descargar la póliza (el usuario escribe 6 o pide el archivo/PDF de su póliza)");
N("pre6", "botResponse", 1500, Y + 160, "📃 Aún no puedo enviar el archivo por WhatsApp, pero este es el resumen de su póliza:");
N(
  "act6",
  "action",
  1500,
  Y + 340,
  "[resumen_poliza]\nResumir la póliza",
  rag("Resume el contrato de {nombre}: plan, vigencia (inicio y vencimiento), cobertura, servicios y condiciones. Usa viñetas cortas.")
);
N("out6", "botResponse", 1500, Y + 520, "{data}");
E("menu", "opt6");
E("opt6", "pre6");
E("pre6", "act6");
E("act6", "out6");
E("out6", "more");

// Option 7: hospitals (also accidents / health emergencies)
N(
  "opt7",
  "userResponse",
  1800,
  Y,
  "Opción 7: hospitales y clínicas disponibles, o el usuario tuvo un accidente o emergencia de salud y necesita un hospital (o escribe 7)"
);
N("ask_loc", "botRequest", 1800, Y + 160, "Indícame tu ubicación actual: calle o colonia y ciudad o estado.");
N("res_loc", "userResponse", 1800, Y + 310, "{ubicacion} = {input}");
N(
  "act7",
  "action",
  1800,
  Y + 440,
  "[hospitales]\nBuscar hospitales cercanos",
  rag("Hospitales y clínicas cubiertos cerca de: {ubicacion}. Lista nombre, localidad y estado. Si no hay datos para esa zona, dilo.")
);
N("out7", "botResponse", 1800, Y + 620, "🏨 {data}");
E("menu", "opt7");
E("opt7", "ask_loc");
E("ask_loc", "res_loc");
E("res_loc", "act7");
E("act7", "out7");
E("out7", "more");

// Option 8: specific question (catch-all: contract, AYA services, hospital requirements)
N(
  "opt8",
  "userResponse",
  2100,
  Y,
  "Opción 8: cualquier otra consulta específica sobre su contrato, el seguro, los servicios de AYA o los requisitos para ingresar a un hospital (o escribe 8)"
);
N(
  "act8",
  "action",
  2100,
  Y + 160,
  "[consulta_especifica]\n{consulta} = {input}\nResponder la consulta con los documentos",
  rag("Contrato de {nombre}. Pregunta del usuario: {consulta}")
);
N("out8", "botResponse", 2100, Y + 340, "{data}");
E("menu", "opt8");
E("opt8", "act8");
E("act8", "out8");
E("out8", "more");

// Reset ("limpiar")
N("menu_clear", "userResponse", 2400, Y, "El usuario escribe 'limpiar' o quiere reiniciar la conversación");
N("reset", "botResponse", 1500, 290, "Conversación reiniciada. Por favor, proporciona tu nombre completo para continuar.");
N("end", "end", 1500, 440);
E("req_clear", "reset");
E("menu", "menu_clear");
E("menu_clear", "reset");
E("reset", "end");

writeFileSync("configuration/inputmodel-flow.json", JSON.stringify({ nodes, edges }, null, 2));
console.log(`configuration/inputmodel-flow.json: ${nodes.length} nodos, ${edges.length} conexiones`);
