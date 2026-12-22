import { extractColorsFromHtml } from '../../websiteColorExtract.mjs';
import { jsonResponse, methodNotAllowed, readJsonBody } from './http.mjs';

export async function handleCrawlFetch(request) {
  if (request.method !== 'POST') {
    return methodNotAllowed();
  }

  const payload = await readJsonBody(request);
  const { url } = payload ?? {};

  if (typeof url !== 'string' || !url.trim()) {
    return jsonResponse({ error: 'url is required' }, 400);
  }

  let normalizedUrl = url.trim();
  if (!/^https?:\/\//i.test(normalizedUrl)) {
    normalizedUrl = `https://${normalizedUrl}`;
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(normalizedUrl);
  } catch {
    return jsonResponse({ error: `"${url}" is not a valid URL` }, 400);
  }

  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    return jsonResponse({ error: 'Only http and https URLs are supported' }, 400);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(normalizedUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SpotBot/1.0)' },
    });

    clearTimeout(timeout);

    if (!response.ok) {
      return jsonResponse({ url: normalizedUrl, error: `Upstream returned ${response.status}` });
    }

    const html = await response.text();
    const colors = extractColorsFromHtml(html);

    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : '';

    let text = html
      .replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/\s{2,}/g, ' ')
      .trim();

    const MAX = 12000;
    const truncated = text.length > MAX;
    if (truncated) text = text.slice(0, MAX);

    return jsonResponse({
      url: normalizedUrl,
      title,
      text,
      colors,
      fetchedAt: new Date().toISOString(),
      truncated,
    });
  } catch (error) {
    clearTimeout(timeout);
    const message = error instanceof Error ? error.message : 'Fetch failed';
    return jsonResponse({
      url: normalizedUrl,
      error: controller.signal.aborted ? 'Request timed out after 8 s' : message,
    });
  }
}
