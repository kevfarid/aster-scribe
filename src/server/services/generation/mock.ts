import "server-only";

import { MOCK_MODE } from "@/lib/env";
import type { DocumentSettings, Session, Template, Transcript } from "@/lib/types";
import { speakerName } from "./source";

/** Demo mode without an OpenAI key: documents and edits are simulated deterministically. */
export function isMockAI() {
  return MOCK_MODE && !process.env.OPENAI_API_KEY;
}

type Block = "reason" | "history" | "pmh" | "meds" | "exam" | "assessment" | "plan" | "safety" | "review";
type Lang = "en" | "es";

/**
 * Hand-written drafts for the two synthetic demo consultations. Every statement
 * is traceable to the synthetic transcript, mirroring the real prompt's rules.
 */
const SCENARIOS: Record<"cough" | "headache", Record<Lang, Record<Block, string>>> = {
  cough: {
    en: {
      reason: "Cough for about two weeks, not improving.",
      history:
        "- Patient reports a mostly dry cough for ~2 weeks, with yellowish sputum in the mornings.\n- Patient reports feeling warm on a few nights last week; temperature not measured.\n- Patient reports mild shortness of breath on climbing stairs (\"maybe\").\n- Denies chest pain.",
      pmh: "- Hypertension.\n- Ex-smoker, quit 3 years ago.",
      meds: "- Lisinopril 10 mg once daily — patient unsure of dose (\"I think it's ten milligrams\") [verify].\n- Allergies: not documented.",
      exam: "- Crackles at the right lung base on auscultation.\n- SpO₂ 96%.\n- Temperature 37.8 °C.",
      assessment:
        "- Possible chest infection, possibly early pneumonia — not confirmed; clinician wants a chest X-ray before deciding on antibiotics.",
      plan: "- Chest X-ray.\n- Antibiotic decision deferred until X-ray result.\n- Review once the X-ray is back (interval not specified) [verify].",
      safety:
        "- Return or attend the emergency department if more breathless, chest pain or high fever.",
      review:
        "- Lisinopril dose stated with uncertainty by the patient [verify].\n- Allergy status not discussed.\n- Follow-up interval not specified.",
    },
    es: {
      reason: "Tos de unas dos semanas de evolución, sin mejoría.",
      history:
        "- Refiere tos mayormente seca de ~2 semanas, con expectoración amarillenta por las mañanas.\n- Refiere sensación de calor algunas noches la semana pasada; temperatura no medida.\n- Refiere disnea leve al subir escaleras (\"quizás\").\n- Niega dolor torácico.",
      pmh: "- Hipertensión arterial.\n- Exfumador, dejó de fumar hace 3 años.",
      meds: "- Lisinopril 10 mg una vez al día — dosis referida sin certeza [verify].\n- Alergias: no documentado.",
      exam: "- Crepitantes en base pulmonar derecha a la auscultación.\n- SpO₂ 96 %.\n- Temperatura 37,8 °C.",
      assessment:
        "- Posible infección respiratoria, posiblemente neumonía incipiente — no confirmada; se solicita radiografía de tórax antes de decidir antibióticos.",
      plan: "- Radiografía de tórax.\n- Decisión sobre antibióticos pendiente del resultado.\n- Revisión con el resultado de la radiografía (plazo no especificado) [verify].",
      safety: "- Volver o acudir a urgencias si aumenta la disnea, dolor torácico o fiebre alta.",
      review:
        "- Dosis de lisinopril referida con incertidumbre [verify].\n- No se comentaron alergias.\n- Plazo de seguimiento no especificado.",
    },
  },
  headache: {
    en: {
      reason: "Headache for about three weeks, almost daily.",
      history:
        "- Patient reports frontal, pressure-like headache for ~3 weeks, almost daily.\n- Worse in the afternoon, when working at the computer.\n- Denies nausea.\n- Reports occasional mild blurred vision at the end of the day that resolves.",
      pmh: "Not documented.",
      meds: "- Paracetamol, \"I think 500\" mg, two to three times a day, almost daily [verify].\n- Allergies: not documented.",
      exam: "- Neurological examination normal.\n- Blood pressure 128/82 mmHg.",
      assessment:
        "- Could be tension-type headache; clinician also wants to rule out a vision problem. Possible contribution from frequent analgesic use was raised.",
      plan: "- Referral to ophthalmology.\n- Advised to reduce paracetamol use.",
      safety: "- Attend the emergency department if a sudden, very severe headache or weakness occurs.",
      review:
        "- Paracetamol dose stated with uncertainty [verify].\n- Allergy status not discussed.\n- Follow-up interval not discussed.",
    },
    es: {
      reason: "Cefalea de unas tres semanas, casi diaria.",
      history:
        "- Refiere cefalea frontal opresiva de ~3 semanas, casi a diario.\n- Empeora por la tarde, frente al ordenador.\n- Niega náuseas.\n- Refiere visión algo borrosa al final del día que cede.",
      pmh: "No documentado.",
      meds: "- Paracetamol, \"creo que de quinientos\" mg, dos o tres veces al día, casi a diario [verify].\n- Alergias: no documentado.",
      exam: "- Exploración neurológica normal.\n- Tensión arterial 128/82 mmHg.",
      assessment:
        "- Podría tratarse de una cefalea tensional; se quiere descartar un problema visual. Se comentó el posible efecto del uso diario de analgésicos.",
      plan: "- Derivación a oftalmología.\n- Se aconseja reducir el paracetamol.",
      safety: "- Acudir a urgencias si aparece un dolor muy intenso y repentino o debilidad.",
      review:
        "- Dosis de paracetamol referida con incertidumbre [verify].\n- No se comentaron alergias.\n- No se comentó plazo de seguimiento.",
    },
  },
};

const HEADING_RULES: [RegExp, Block[]][] = [
  [/subjective|subjetivo/i, ["reason", "history", "pmh", "meds"]],
  [/reason|motivo/i, ["reason"]],
  [/presenting|interval|actual|evoluci/i, ["history"]],
  [/relevant history|antecedentes|past/i, ["pmh"]],
  [/medication|medicaci|tratamiento actual/i, ["meds"]],
  [/objective|exam|exploraci|result/i, ["exam"]],
  [/assessment|impression|progress|valoraci|impresi/i, ["assessment"]],
  [/plan/i, ["plan"]],
  [/education|safety|seguridad|educaci/i, ["safety"]],
];

const HEADINGS_ES: Record<string, string> = {
  Subjective: "Subjetivo",
  Objective: "Objetivo",
  Assessment: "Valoración",
  Plan: "Plan",
  "Reason for visit": "Motivo de consulta",
  "History of presenting complaint": "Enfermedad actual",
  "Relevant history": "Antecedentes relevantes",
  Examination: "Exploración",
  Impression: "Impresión clínica",
  "Patient education and safety-netting": "Educación y signos de alarma",
  "Reason for follow-up": "Motivo del seguimiento",
  "Interval history": "Evolución desde la última visita",
  "Current medications": "Medicación actual",
  "Examination and results": "Exploración y resultados",
  "Assessment of progress": "Valoración de la evolución",
  "Plan and next review": "Plan y próxima revisión",
};

function detectScenario(transcripts: Transcript[]) {
  const text = transcripts.map((t) => t.full_text).join(" ").toLowerCase();
  if (text.includes("cough")) return "cough" as const;
  if (text.includes("dolor de cabeza") || text.includes("cefalea")) return "headache" as const;
  return null;
}

/** For any other source: quote what was said, attributed by speaker, without interpretation. */
function extractiveBlocks(session: Session, transcripts: Transcript[], lang: Lang): Record<Block, string> {
  const nd = lang === "es" ? "No documentado." : "Not documented.";
  const lines = transcripts.flatMap((t) =>
    t.segments.map((s) => ({ who: speakerName(t.speaker_labels, s.speaker), text: s.text })),
  );
  const quote = (who: string) =>
    lines
      .filter((l) => l.who === who)
      .slice(0, 8)
      .map((l) => `- "${l.text}"`)
      .join("\n");
  return {
    reason: nd,
    history: quote("Patient") || nd,
    pmh: session.context.trim() || nd,
    meds: nd,
    exam: session.observations.trim() || nd,
    assessment: nd,
    plan: quote("Clinician") || nd,
    safety: nd,
    review:
      lang === "es"
        ? "- Borrador extractivo: revise y redacte cada sección a partir de las citas."
        : "- Extractive draft: review and write up each section from the quotes.",
  };
}

export function mockDocumentMarkdown(opts: {
  template: Template;
  settings: DocumentSettings;
  session: Session;
  transcripts: Transcript[];
}) {
  const lang: Lang = opts.settings.language;
  const scenario = detectScenario(opts.transcripts);
  const blocks = scenario ? SCENARIOS[scenario][lang] : extractiveBlocks(opts.session, opts.transcripts, lang);
  const nd = lang === "es" ? "No documentado." : "Not documented.";
  const reviewHeading = lang === "es" ? "Puntos para revisión clínica" : "Items for clinician review";
  const demoNote =
    lang === "es"
      ? "- Modo demo: borrador simulado sin modelo de IA. Configure OPENAI_API_KEY para borradores reales."
      : "- Demo mode: simulated draft without an AI model. Set OPENAI_API_KEY for real drafts.";

  if (opts.template.category === "letter") {
    const plain = (b: string) => b.replace(/^- /gm, "").replace(/\[verify\]/g, "").replace(/\n/g, " ");
    const body =
      lang === "es"
        ? `Estimado/a paciente:\n\nHoy hablamos sobre: ${plain(blocks.reason)}\n\nLo que encontramos: ${plain(blocks.exam)}\n\nPróximos pasos: ${plain(blocks.plan)}\n\nCuándo pedir ayuda urgente: ${plain(blocks.safety)}\n\nSu equipo de atención`
        : `Dear patient,\n\nToday we talked about: ${plain(blocks.reason)}\n\nWhat we found: ${plain(blocks.exam)}\n\nWhat happens next: ${plain(blocks.plan)}\n\nWhen to get urgent help: ${plain(blocks.safety)}\n\nYour care team`;
    return `${body}\n\n## ${reviewHeading}\n${blocks.review}\n${demoNote}\n`;
  }

  const headings = [...opts.template.instructions.matchAll(/^##\s+(.+)$/gm)].map((m) => m[1].trim());
  const sections = (headings.length ? headings : ["Subjective", "Objective", "Assessment", "Plan"]).map((h) => {
    const rule = HEADING_RULES.find(([re]) => re.test(h));
    const content = rule ? rule[1].map((b) => blocks[b]).filter((c) => c && c !== nd).join("\n") || nd : nd;
    const title = lang === "es" ? (HEADINGS_ES[h] ?? h) : h;
    return `## ${title}\n${content}`;
  });

  const concise = opts.settings.detailLevel === "concise";
  const body = sections
    .map((s) => (concise ? s.split("\n").slice(0, 3).join("\n") : s))
    .join("\n\n");
  return `${body}\n\n## ${reviewHeading}\n${blocks.review}\n${demoNote}\n`;
}

/** Minimal HTML → Markdown for the editor's own output (headings, lists, paragraphs). */
function htmlToMarkdown(html: string) {
  return html
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, "\n# $1\n")
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, "\n## $1\n")
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, "\n### $1\n")
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_, c: string) => `- ${c.replace(/<\/?p[^>]*>/gi, "").trim()}\n`)
    .replace(/<(strong|b)>([\s\S]*?)<\/\1>/gi, "**$2**")
    .replace(/<(em|i)>([\s\S]*?)<\/\1>/gi, "*$2*")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Simulated AI edit: shortening actions trim to the first sentence; others keep the text. */
export function mockTransformMarkdown(opts: { action: string; selectionHtml?: string; documentHtml: string }) {
  const md = htmlToMarkdown(opts.selectionHtml ?? opts.documentHtml);
  if (opts.action !== "summarize" && opts.action !== "concise") return md;
  return md
    .split("\n")
    .map((line) => {
      if (line.startsWith("#") || line.length < 90) return line;
      const m = line.match(/^(.*?[.!?])(\s|$)/);
      return m ? m[1] : line;
    })
    .join("\n");
}

/** Stream text in small chunks so the UI behaves like a real model response. */
export function simulatedTextStream(text: string) {
  const encoder = new TextEncoder();
  const chunks = text.match(/[\s\S]{1,24}/g) ?? [];
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      for (const c of chunks) {
        controller.enqueue(encoder.encode(c));
        await new Promise((r) => setTimeout(r, 18));
      }
      controller.close();
    },
  });
}
