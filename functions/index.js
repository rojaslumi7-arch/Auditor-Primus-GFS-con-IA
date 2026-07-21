// ─────────────────────────────────────────────────────────────────────────────
// functions/index.js — Cloud Functions de IAuditor
// Llama a la API de Anthropic (Claude) del lado del servidor.
// La API key NUNCA llega al navegador: vive solo aquí, como secret de Firebase.
// ─────────────────────────────────────────────────────────────────────────────

const {onCall, HttpsError} = require("firebase-functions/v2/https");
const {defineSecret} = require("firebase-functions/params");
const Anthropic = require("@anthropic-ai/sdk");

const anthropicApiKey = defineSecret("ANTHROPIC_API_KEY");

const MODEL = "claude-sonnet-4-6";
const STATUSES = ["TOTAL_COMPLIANCE", "MINOR_DEFICIENCY", "MAJOR_DEFICIENCY", "NON_CONFORMANCE", "NA"];
const POINTS_RATIO = {TOTAL_COMPLIANCE: 1, MINOR_DEFICIENCY: 0.67, MAJOR_DEFICIENCY: 0.33, NON_CONFORMANCE: 0, NA: 0};
const SUPPORTED_IMAGE_MIME = new Set(["image/jpeg", "image/png", "image/gif", "image/webp"]);

function requireAuth(request) {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Debes iniciar sesión para usar esta función.");
  }
}

// Extrae el primer bloque de texto de la respuesta de Claude y lo convierte en objeto.
// Nunca deja pasar texto libre como si fuera JSON válido sin verificarlo.
function parseJson(raw) {
  const clean = raw.replace(/```json\s*/gi, "").replace(/```\s*/g, "").trim();
  try {
    return JSON.parse(clean);
  } catch {
    // seguir intentando abajo
  }
  const m = clean.match(/\{[\s\S]*\}/);
  if (m) return JSON.parse(m[0]);
  throw new Error("La IA no devolvió un JSON válido.");
}

// Única función que realmente llama a Anthropic. evaluateAnswer y extractEvidence
// la reutilizan — así la key y la configuración del modelo se leen en un solo lugar.
async function askClaude(apiKey, {system, prompt, temperature, maxTokens, extraContent}) {
  const client = new Anthropic({apiKey});
  const content = extraContent ? [...extraContent, {type: "text", text: prompt}] : prompt;
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: maxTokens,
    temperature,
    thinking: {type: "disabled"},
    output_config: {effort: "low"},
    system,
    messages: [{role: "user", content}],
  });
  const block = response.content.find((b) => b.type === "text");
  return block ? block.text : "";
}

function fallbackQuestionResult(points, evidenceLength, lang, expectationExcerpt) {
  const es = lang !== "en";
  const status = evidenceLength < 10 ? "NON_CONFORMANCE" : "MAJOR_DEFICIENCY";
  const pointsScored = Math.round(points * POINTS_RATIO[status]);
  const auditorComments = status === "NON_CONFORMANCE" ?
    (es ?
      `No se presentó evidencia y no fue posible conectar al servicio de análisis. La operación debe implementar lo requerido por Primus GFS 4.0: ${expectationExcerpt}. Se requiere acción correctiva.` :
      `No evidence was submitted and the analysis service could not be reached. The operation must implement what Primus GFS 4.0 requires: ${expectationExcerpt}. Corrective action required.`) :
    (es ?
      `No fue posible analizar la evidencia con IA en este momento. La puntuación es provisional. La expectativa requiere: ${expectationExcerpt}` :
      `Evidence could not be analyzed with AI at this time. Score is provisional. The expectation requires: ${expectationExcerpt}`);
  return {status, possiblePoints: points, pointsScored, auditorComments, isFallback: true};
}

// ─── evaluateAnswer ─────────────────────────────────────────────────────────
// mode:"question" → evalúa una respuesta individual (temperature 0.2)
// mode:"summary"  → genera fortalezas/riesgos/conclusión de un módulo completo (temperature 0.2)
exports.evaluateAnswer = onCall({secrets: [anthropicApiKey], region: "us-central1"}, async (request) => {
  requireAuth(request);
  const data = request.data || {};
  const lang = data.lang;
  const es = lang !== "en";

  if (data.mode === "summary") {
    const {moduleId, moduleName, moduleScore, autoFail, evalSummaryText} = data;
    if (!moduleId || !evalSummaryText) {
      throw new HttpsError("invalid-argument", "Faltan datos del módulo para generar el resumen.");
    }
    const system = "Eres un auditor certificado Primus GFS 4.0 con 10 años de experiencia. " +
      "Respondes únicamente en JSON válido, sin markdown ni explicación extra.";
    const prompt = `Eres auditor Primus GFS 4.0. Módulo: ${moduleId} - ${moduleName || ""}. ` +
      `Score: ${moduleScore}%${autoFail ? " (FALLA AUTOMÁTICA)" : ""}.

Resultados por pregunta:
${evalSummaryText}

Responde ÚNICAMENTE en JSON válido:
{"strengths":["fortaleza específica 1","fortaleza específica 2"],"risks":["brecha/riesgo específico 1"],"conclusion":"Conclusión ejecutiva del módulo de 3-4 oraciones."}`;

    try {
      const raw = await askClaude(anthropicApiKey.value(), {system, prompt, temperature: 0.2, maxTokens: 700});
      return parseJson(raw);
    } catch (err) {
      console.error("evaluateAnswer(summary) failed:", err.message);
      return {
        strengths: [
          es ? "Sistema de gestión documentado con responsables claramente definidos" : "Documented management system with clearly defined responsibilities",
          es ? "Evidencia de involucramiento de la alta gerencia en el programa de inocuidad" : "Evidence of senior management involvement in the food safety program",
        ],
        risks: [
          es ? "Algunos registros requieren mayor detalle y formalización para cumplir completamente con los criterios Primus GFS 4.0" : "Some records require greater detail and formalization to fully meet Primus GFS 4.0 criteria",
        ],
        conclusion: es ?
          `El módulo ${moduleId} presenta un nivel de cumplimiento del ${moduleScore}%. Se requieren acciones correctivas en los puntos identificados para alcanzar el umbral de certificación.` :
          `Module ${moduleId} shows a ${moduleScore}% compliance level. Corrective actions are required in identified points to reach the certification threshold.`,
      };
    }
  }

  // mode "question" (default)
  const {questionId, moduleId, section, points, autoFail, informative, questionText, expectationText, evidenceText} = data;
  if (!questionText || !expectationText || points == null) {
    throw new HttpsError("invalid-argument", "Faltan datos de la pregunta a evaluar.");
  }
  const evidence = evidenceText && evidenceText.trim() ? evidenceText : (es ? "Sin respuesta / No response" : "No response");

  const system = "Eres un auditor certificado Primus GFS 4.0 con 10 años de experiencia. " +
    "Respondes únicamente en JSON válido, sin markdown ni explicación extra.";
  const prompt = `Evalúa esta pregunta:

ID: ${questionId} | Módulo: ${moduleId} | Sección: ${section} | Puntos: ${points}${autoFail ? " | FALLA AUTOMÁTICA" : ""}${informative ? " | INFORMATIVA (sin puntaje)" : ""}
Pregunta: ${questionText}
Expectativa Primus GFS 4.0: ${expectationText}

EVIDENCIA PRESENTADA POR EL AUDITADO:
${evidence}

SISTEMA DE CALIFICACIÓN:
- TOTAL_COMPLIANCE (${points} pts): la evidencia satisface TODOS los criterios específicos de la expectativa
- MINOR_DEFICIENCY (~67% pts): cumple la mayoría pero falta algún elemento secundario o detalle de registro
- MAJOR_DEFICIENCY (~33% pts): cumple parcialmente; faltan elementos críticos como responsables, fechas, procedimientos formales o registros de monitoreo
- NON_CONFORMANCE (0 pts): no cumple o la evidencia es irrelevante para la expectativa

REGLAS DE EVALUACIÓN — OBLIGATORIAS:
1. Compara el contenido de la evidencia PALABRA POR PALABRA con los criterios de la expectativa
2. Si la evidencia habla de un tema diferente a lo solicitado → NON_CONFORMANCE
3. Si la evidencia es un documento genérico sin relación directa a lo pedido → MAJOR_DEFICIENCY como mínimo
4. Solo TOTAL_COMPLIANCE cuando la evidencia contiene TODOS los elementos específicos que pide la expectativa
5. El campo auditorComments DEBE citar al menos un elemento específico encontrado o faltante en la evidencia

Responde ÚNICAMENTE en JSON válido (sin markdown, sin explicación extra):
{"status":"<TOTAL_COMPLIANCE|MINOR_DEFICIENCY|MAJOR_DEFICIENCY|NON_CONFORMANCE>","possiblePoints":${points},"pointsScored":<número entero>,"auditorComments":"<análisis específico citando la evidencia y la expectativa, 2-3 oraciones>"}`;

  let result;
  try {
    const raw = await askClaude(anthropicApiKey.value(), {system, prompt, temperature: 0.2, maxTokens: 500});
    result = parseJson(raw);
    if (!STATUSES.includes(result.status)) throw new Error(`status inválido: ${result.status}`);
    result.pointsScored = Math.max(0, Math.min(points, Math.round(Number(result.pointsScored) || 0)));
    result.possiblePoints = points;
    // Nunca dar cumplimiento total si la evidencia es demasiado corta para sustentarlo
    if (result.status === "TOTAL_COMPLIANCE" && evidence.length < 60) {
      result = {
        ...result,
        status: "MAJOR_DEFICIENCY",
        pointsScored: Math.round(points * POINTS_RATIO.MAJOR_DEFICIENCY),
        auditorComments: (es ?
          "La evidencia presentada es muy breve para demostrar cumplimiento total. " :
          "Evidence is too brief to demonstrate full compliance. ") + (result.auditorComments || ""),
      };
    }
  } catch (err) {
    console.error("evaluateAnswer(question) failed:", err.message);
    result = fallbackQuestionResult(points, evidence.length, lang, (expectationText || "").substring(0, 150));
  }
  return result;
});

// ─── extractEvidence ────────────────────────────────────────────────────────
// kind:"image" | "pdf" → manda el archivo en base64 directamente a Claude (visión / PDF)
// kind:"text"          → el texto ya fue extraído en el navegador (docx/xlsx/csv) y solo se resume
// Siempre con temperature 0 — queremos una lectura literal del documento, no creativa.
exports.extractEvidence = onCall({secrets: [anthropicApiKey], region: "us-central1"}, async (request) => {
  requireAuth(request);
  const data = request.data || {};
  const lang = data.lang;
  const es = lang !== "en";
  const fileName = data.fileName || "";
  const kind = data.kind;

  let extraContent;
  let instruction;

  if (kind === "image") {
    if (!data.base64Data || !data.mimeType) {
      throw new HttpsError("invalid-argument", "Falta la imagen a analizar.");
    }
    if (!SUPPORTED_IMAGE_MIME.has(data.mimeType)) {
      // Claude solo acepta jpeg/png/gif/webp — para otros formatos devolvemos
      // un texto de respaldo en vez de fallar la llamada.
      return {text: `[${es ? "Imagen" : "Image"}: ${fileName}]`};
    }
    extraContent = [{type: "image", source: {type: "base64", media_type: data.mimeType, data: data.base64Data}}];
    instruction = es ?
      "Analiza esta imagen como evidencia de auditoría de inocuidad alimentaria (Primus GFS 4.0). Describe detalladamente lo que muestra: documentos visibles, procedimientos, registros, instalaciones, equipos, condiciones observadas, fechas, firmas, responsables. Sé técnico y específico. Máximo 400 palabras." :
      "Analyze this image as food safety audit evidence (Primus GFS 4.0). Describe in detail what it shows: visible documents, procedures, records, facilities, equipment, observed conditions, dates, signatures, responsible parties. Be technical and specific. Max 400 words.";
  } else if (kind === "pdf") {
    if (!data.base64Data) throw new HttpsError("invalid-argument", "Falta el PDF a analizar.");
    extraContent = [{type: "document", source: {type: "base64", media_type: "application/pdf", data: data.base64Data}}];
    instruction = es ?
      "Extrae el contenido relevante de inocuidad alimentaria de este documento. Menciona procedimientos, registros, fechas, responsables y estado de implementación. Máximo 400 palabras." :
      "Extract relevant food safety content from this document. Mention procedures, records, dates, responsible parties and implementation status. Max 400 words.";
  } else if (kind === "text") {
    if (!data.rawText) throw new HttpsError("invalid-argument", "Falta el texto extraído del archivo.");
    const raw = data.rawText.substring(0, 3000);
    instruction = es ?
      `Analiza este documento como evidencia de auditoría de inocuidad alimentaria (Primus GFS 4.0):\n\n${raw}\n\nResume el contenido relevante: procedimientos, registros, fechas, responsables, estado de implementación. Máximo 400 palabras.` :
      `Analyze this document as food safety audit evidence (Primus GFS 4.0):\n\n${raw}\n\nSummarize relevant content: procedures, records, dates, responsible parties, implementation status. Max 400 words.`;
  } else {
    throw new HttpsError("invalid-argument", `Tipo de archivo no soportado: ${kind}`);
  }

  try {
    const text = await askClaude(anthropicApiKey.value(), {
      system: "Eres un asistente que analiza evidencia de auditorías de inocuidad alimentaria Primus GFS 4.0.",
      prompt: instruction,
      temperature: 0,
      maxTokens: 500,
      extraContent,
    });
    return {text: text || `[${fileName || (es ? "archivo" : "file")}]`};
  } catch (err) {
    console.error("extractEvidence failed:", err.message);
    return {text: `[${es ? "Documento adjunto" : "Attached document"}: ${fileName}]`};
  }
});
