import "server-only";

import type { TranscriptSegment } from "@/lib/types";
import type { TranscriptionInput, TranscriptionProvider, TranscriptionResult } from "./types";

/**
 * Development-only provider returning a synthetic consultation, so the full
 * workflow can be exercised without a Deepgram key or real patient audio.
 */
const SCRIPT: Record<"en" | "es", [number, string][]> = {
  en: [
    [0, "Hi, come on in. What brings you in today?"],
    [1, "I've had this cough for about two weeks now, and it's not getting better."],
    [0, "Is it a dry cough or are you bringing anything up?"],
    [1, "Mostly dry, but in the mornings there's some yellowish phlegm."],
    [0, "Any fever, shortness of breath or chest pain?"],
    [1, "I felt warm a few nights last week but I didn't measure it. No chest pain. I get a bit short of breath climbing stairs, maybe."],
    [0, "Do you smoke, and are you taking any medications at the moment?"],
    [1, "I quit smoking three years ago. I take lisinopril for blood pressure, I think it's ten milligrams, once a day."],
    [0, "Okay. I'm listening to your chest now. I can hear some crackles at the right base. Your oxygen saturation is ninety-six percent and temperature today is thirty-seven point eight."],
    [0, "This could be a chest infection, possibly early pneumonia, but I'd like a chest X-ray to be sure before we decide on antibiotics."],
    [1, "Okay. Should I be worried?"],
    [0, "Not at this stage. If you get more breathless, have chest pain or a high fever, please come back or go to the emergency department. Let's review once the X-ray is back."],
  ],
  es: [
    [0, "Buenos días, pase. ¿Qué le trae por aquí hoy?"],
    [1, "Tengo dolor de cabeza desde hace unas tres semanas, casi todos los días."],
    [0, "¿Dónde le duele y cómo describiría el dolor?"],
    [1, "Aquí en la frente, como una presión. Empeora por la tarde, cuando estoy frente al ordenador."],
    [0, "¿Ha tenido náuseas, cambios en la visión o debilidad en algún lado del cuerpo?"],
    [1, "Náuseas no. A veces veo un poco borroso al final del día, pero se me pasa."],
    [0, "¿Toma algún medicamento para el dolor?"],
    [1, "Paracetamol, creo que de quinientos, dos o tres veces al día, casi todos los días."],
    [0, "La exploración neurológica es normal y la tensión arterial es de ciento veintiocho sobre ochenta y dos."],
    [0, "Podría tratarse de una cefalea tensional, aunque también quiero descartar un problema de vista. Le voy a derivar al oftalmólogo."],
    [0, "Intente reducir el paracetamol; usarlo a diario puede empeorar los dolores. Si aparece un dolor muy intenso y repentino o debilidad, acuda a urgencias."],
  ],
};

/** Synthetic diarized segments for the demo consultation in the given language. */
export function syntheticSegments(lang: "en" | "es"): TranscriptSegment[] {
  let t = 0;
  return SCRIPT[lang].map(([speaker, text]) => {
    const start = t;
    t += Math.max(2, Math.round(text.split(" ").length / 2.5));
    return { speaker, start, end: t, text };
  });
}

export class MockTranscriptionProvider implements TranscriptionProvider {
  readonly name = "mock";

  async transcribe({ language }: TranscriptionInput): Promise<TranscriptionResult> {
    const lang = language === "es" ? "es" : "en";
    const segments = syntheticSegments(lang);
    const t = segments.at(-1)?.end ?? 0;
    await new Promise((r) => setTimeout(r, 800));
    return {
      provider: this.name,
      language: lang,
      segments,
      fullText: segments.map((s) => s.text).join(" "),
      durationSeconds: t,
    };
  }
}
