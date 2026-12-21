import type { BackendFile } from "./api";

export type AtlasSuggestion = {
  question: string;
  file?: { id: string; name: string; mime: string };
};

const prompts = [
  "Which files mention deadlines or due dates?",
  "Summarize my most recent file in two sentences.",
  "What decisions are recorded in my notes?",
];

export function buildPromptSuggestions(
  files: Pick<BackendFile, "id" | "name" | "mime" | "status" | "extractedText">[],
): AtlasSuggestion[] {
  // Keep extracted text out of the start screen's serialized props.
  const readable = files.filter((file) => file.status === "ready" && file.extractedText?.trim());
  const starters = readable.slice(0, 3).map(({ id, name, mime }, index) => ({
    file: { id, name, mime },
    question: [`Summarize ${name}`, `What’s in ${name}?`, `Give me the key points from ${name}`][index],
  }));
  if (!files.length) return [];
  return [...starters, ...prompts.map((question) => ({ question }))].slice(0, 3);
}
