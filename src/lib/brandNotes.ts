import { BrandNote } from '../types';

export function brandNotesToPromptText(notes: BrandNote[]): string {
  return notes
    .map((note) => note.content.trim())
    .filter(Boolean)
    .join('\n\n');
}

export function createBrandNote(content: string): BrandNote {
  return {
    id: crypto.randomUUID(),
    content: content.trim(),
    createdAt: new Date().toISOString(),
  };
}

export function normalizeBrandNotes(value: unknown): BrandNote[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => normalizeBrandNote(item))
      .filter((note): note is BrandNote => Boolean(note));
  }
  if (typeof value === 'string' && value.trim()) {
    return value
      .split(/\n\n+/)
      .map((part) => part.trim())
      .filter(Boolean)
      .map((content) => createBrandNote(content));
  }
  return [];
}

function normalizeBrandNote(value: unknown): BrandNote | null {
  if (!value || typeof value !== 'object') return null;
  const item = value as Partial<BrandNote>;
  const content = typeof item.content === 'string' ? item.content.trim() : '';
  if (!content) return null;
  return {
    id: typeof item.id === 'string' ? item.id : crypto.randomUUID(),
    content,
    createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
  };
}

export function formatNoteTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Saved';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
