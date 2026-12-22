const HEX_PATTERN = /#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/g;
const RGB_PATTERN = /rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/g;

function rgbToHex(r, g, b) {
  const clamp = (n) => Math.max(0, Math.min(255, Number(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
  ).toLowerCase();
}

export function normalizeHex(color) {
  if (typeof color !== 'string') return null;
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
  if (rgbMatch) return rgbToHex(rgbMatch[1], rgbMatch[2], rgbMatch[3]);

  return null;
}

function recordColor(counts, raw) {
  const hex = normalizeHex(raw);
  if (!hex) return;
  counts.set(hex, (counts.get(hex) ?? 0) + 1);
}

function scanTextForColors(text, counts) {
  if (!text) return;
  for (const match of text.matchAll(HEX_PATTERN)) {
    recordColor(counts, match[0]);
  }
  for (const match of text.matchAll(RGB_PATTERN)) {
    recordColor(counts, rgbToHex(match[1], match[2], match[3]));
  }
}

/**
 * Extract hex colors from raw HTML before tags/styles are stripped for text.
 */
export function extractColorsFromHtml(html) {
  const counts = new Map();

  for (const match of html.matchAll(
    /<meta[^>]+name=["']theme-color["'][^>]+content=["']([^"']+)["']/gi,
  )) {
    recordColor(counts, match[1]);
  }
  for (const match of html.matchAll(
    /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']theme-color["']/gi,
  )) {
    recordColor(counts, match[1]);
  }

  for (const match of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) {
    scanTextForColors(match[1], counts);
    for (const decl of match[1].matchAll(/--[\w-]+:\s*([^;}\n]+)/g)) {
      recordColor(counts, decl[1].trim());
    }
  }

  for (const match of html.matchAll(/\sstyle=["']([^"']+)["']/gi)) {
    scanTextForColors(match[1], counts);
  }

  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);

  return sorted.slice(0, 12).map(([hex], index) => ({
    hex,
    label: index === 0 ? 'primary' : index === 1 ? 'accent' : undefined,
  }));
}
