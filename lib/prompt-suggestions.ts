/* -------------------------------------------------------------------------- */
/* Suggested prompts for the Atlas empty state.                                */
/*                                                                             */
/* If the user has uploaded any files, we generate prompts pinned to their    */
/* actual filenames — feels grounded, archival, intelligent. If they have no  */
/* files yet, we fall back to generic Atlas-style prompts.                    */
/* -------------------------------------------------------------------------- */

const GENERIC: string[] = [
  "Summarize my most recent file in two sentences.",
  "What programming languages am I familiar with?",
  "Which files mention deadlines or due dates?",
];

const TEMPLATES: ((name: string) => string)[] = [
  (n) => `Summarize ${n}`,
  (n) => `What's in ${n}?`,
  (n) => `Give me key points from ${n}`,
  (n) => `What does ${n} cover?`,
];

export function buildPromptSuggestions(
  files: { name: string }[],
): string[] {
  if (!files || files.length === 0) return GENERIC;

  const fileBased = files
    .slice(0, 3)
    .map((f, i) => TEMPLATES[i % TEMPLATES.length](f.name));

  // Pad with generic prompts when the user has < 3 files so we always show 3.
  return [...fileBased, ...GENERIC].slice(0, 3);
}
