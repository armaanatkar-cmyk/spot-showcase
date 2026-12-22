import type { BrandColor, BrandProfile, ClarificationQuestion } from '../types';

const HEX_IN_TEXT = /#[0-9a-fA-F]{3,8}\b/g;

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
  ).toLowerCase();
}

export function normalizeHex(color: string): string | null {
  const raw = color.trim();
  if (!raw) return null;

  const hexMatch = raw.match(/^#([0-9a-fA-F]{3,8})$/);
  if (hexMatch) {
    let h = hexMatch[1].toLowerCase();
    if (h.length === 3) {
      h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    } else if (h.length === 4) {
      h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2] + h[3] + h[3];
    }
    if (h.length === 8) h = h.slice(0, 6);
    if (h.length !== 6) return null;
    return `#${h}`;
  }

  const rgbMatch = raw.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i);
  if (rgbMatch) return rgbToHex(Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3]));

  return null;
}

export function buildAllowedHexSet(
  websiteColors: BrandColor[],
  visionHexes: string[],
): Set<string> {
  const allowed = new Set<string>();
  for (const c of websiteColors) {
    const n = normalizeHex(c.hex);
    if (n) allowed.add(n);
  }
  for (const h of visionHexes) {
    const n = normalizeHex(h);
    if (n) allowed.add(n);
  }
  return allowed;
}

export function constrainProfileColors(
  profile: BrandProfile,
  websiteColors: BrandColor[],
  visionHexes: string[],
): BrandProfile {
  const allowed = buildAllowedHexSet(websiteColors, visionHexes);

  if (allowed.size === 0) {
    return { ...profile, colors: [] };
  }

  const filtered = profile.colors
    .map((c) => {
      const hex = normalizeHex(c.hex);
      return hex ? { ...c, hex } : null;
    })
    .filter((c): c is BrandColor => c !== null && allowed.has(c.hex));

  if (filtered.length > 0) {
    return { ...profile, colors: filtered };
  }

  const fallback: BrandColor[] = [];
  if (websiteColors.length > 0) {
    for (const c of websiteColors) {
      const hex = normalizeHex(c.hex);
      if (hex && !fallback.some((x) => x.hex === hex)) {
        fallback.push({ hex, label: c.label });
      }
    }
  } else {
    for (const h of visionHexes) {
      const hex = normalizeHex(h);
      if (hex && !fallback.some((x) => x.hex === hex)) {
        fallback.push({ hex, label: fallback.length === 0 ? 'primary' : undefined });
      }
    }
  }

  return { ...profile, colors: fallback.slice(0, 8) };
}

export function questionUsesUnknownHexes(question: string, allowed: Set<string>): boolean {
  const mentioned = question.match(HEX_IN_TEXT) ?? [];
  if (mentioned.length === 0) return false;
  if (allowed.size === 0) return true;
  return mentioned.some((raw) => {
    const n = normalizeHex(raw);
    return !n || !allowed.has(n);
  });
}

export function buildColorClarificationQuestion(profile: BrandProfile): ClarificationQuestion | null {
  const colors = profile.colors.filter((c) => normalizeHex(c.hex));

  if (colors.length === 0) {
    if (!profile.visualStyle.trim()) return null;
    return {
      id: crypto.randomUUID(),
      question: `I described your look as "${profile.visualStyle.trim()}" — does that match how you want to present the brand?`,
      field: 'visualStyle',
      options: [
        'Yes, that captures it',
        'Mostly — a few tweaks',
        'Not quite — different aesthetic',
        'Something else…',
      ],
    };
  }

  if (colors.length === 1) {
    const c = colors[0];
    const label = c.label ? ` (${c.label})` : '';
    return {
      id: crypto.randomUUID(),
      question: `I picked up ${c.hex}${label} from your site — is that a core brand color?`,
      field: 'colors',
      options: [
        'Yes, that’s a main brand color',
        'It’s used sometimes, not primary',
        'No — our palette is different',
        'Something else…',
      ],
    };
  }

  const list = colors
    .slice(0, 4)
    .map((c) => `${c.hex}${c.label ? ` (${c.label})` : ''}`)
    .join(', ');

  return {
    id: crypto.randomUUID(),
    question: `From your site I noticed these colors: ${list}. Do these match your main palette?`,
    field: 'colors',
    options: [
      'Yes, those are our main colors',
      'Close — similar tones, different shades',
      'No — our palette is different',
      'Something else…',
    ],
  };
}
