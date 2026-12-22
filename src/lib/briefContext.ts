import { ProjectBrief } from '../types';

const MAX_PASTED_CONTEXT_CHARS = 14_000;

/** Remove duplicate paragraphs and cap size so API calls stay reliable. */
export function sanitizePastedContext(text: string, maxChars = MAX_PASTED_CONTEXT_CHARS): string {
  const trimmed = text.trim();
  if (!trimmed) return '';

  const paragraphs = trimmed.split(/\n\n+/).map((p) => p.trim()).filter(Boolean);
  const seen = new Set<string>();
  const unique: string[] = [];

  for (const paragraph of paragraphs) {
    const key = paragraph.replace(/\s+/g, ' ').toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(paragraph);
  }

  let result = unique.join('\n\n');
  if (result.length <= maxChars) return result;

  const intentMatch = result.match(/Video intent:[^\n]+/i);
  const intentBlock = intentMatch?.[0] ?? '';
  const headBudget = Math.floor(maxChars * 0.45);
  const tailBudget = Math.floor(maxChars * 0.35);
  const head = result.slice(0, headBudget).trim();
  const tail = result.slice(-tailBudget).trim();

  return [head, '…', intentBlock, tail].filter(Boolean).join('\n\n').slice(0, maxChars);
}

export function sanitizeProjectBrief(brief: ProjectBrief): ProjectBrief {
  const pastedContext = sanitizePastedContext(brief.pastedContext);
  if (pastedContext === brief.pastedContext) return brief;
  return { ...brief, pastedContext };
}
