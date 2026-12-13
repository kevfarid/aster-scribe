import { z } from "zod";

export const uuid = z.uuid();

export const languageSchema = z.enum(["en", "es", "multi"]);

export const documentSettingsSchema = z.object({
  detailLevel: z.enum(["concise", "standard", "detailed"]).default("standard"),
  style: z.enum(["bullets", "narrative", "mixed"]).default("mixed"),
  language: z.enum(["en", "es"]).default("en"),
  instructions: z.string().max(2000).optional(),
});

export const patientInputSchema = z.object({
  full_name: z.string().trim().min(1, "Name is required").max(200),
  date_of_birth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .or(z.literal("").transform(() => null)),
  sex: z.enum(["female", "male", "other", "unknown"]).nullable(),
  external_id: z.string().trim().max(100).nullable(),
  notes: z.string().max(5000).default(""),
});

export const templateInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  description: z.string().trim().max(500).default(""),
  instructions: z.string().trim().min(10, "Describe the sections the note should contain").max(8000),
});

export const sessionUpdateSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  patient_id: uuid.nullable().optional(),
  language: languageSchema.optional(),
  context: z.string().max(20000).optional(),
  observations: z.string().max(20000).optional(),
});

export const generateRequestSchema = z.object({
  sessionId: uuid,
  templateId: uuid,
  title: z.string().trim().min(1).max(200).optional(),
  settings: documentSettingsSchema,
});

export const transformActions = [
  "rewrite",
  "summarize",
  "expand",
  "concise",
  "patient_friendly",
  "custom",
] as const;

export const transformRequestSchema = z.object({
  action: z.enum(transformActions),
  instruction: z.string().trim().max(2000).optional(),
  /** HTML of the selected range; omitted when the whole document is targeted. */
  selectionHtml: z.string().max(50000).optional(),
  documentHtml: z.string().max(200000),
});

export const registerRecordingSchema = z.object({
  sessionId: uuid,
  storagePath: z.string().min(1).max(500),
  mimeType: z.string().min(1).max(100),
  durationSeconds: z.number().int().min(0).max(60 * 60 * 6),
  sizeBytes: z.number().int().min(0),
});
