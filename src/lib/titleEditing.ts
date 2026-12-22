export const DEFAULT_CHAT_TITLE = 'Untitled video idea';
export const DEFAULT_PROJECT_TITLE = 'Untitled project';

export function normalizeChatTitle(value: string): string {
  const trimmed = value.trim();
  return trimmed || DEFAULT_CHAT_TITLE;
}

export function normalizeProjectTitle(value: string): string {
  const trimmed = value.trim();
  return trimmed || DEFAULT_PROJECT_TITLE;
}
