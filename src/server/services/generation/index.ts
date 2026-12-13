import "server-only";

export { getDocumentModel } from "./provider";
export * from "./prompts";
export * from "./source";
export { isMockAI, mockDocumentMarkdown, mockTransformMarkdown, simulatedTextStream } from "./mock";
