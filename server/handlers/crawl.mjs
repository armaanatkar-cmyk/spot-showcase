import { extractColorsFromHtml } from '../websiteColorExtract.mjs';

/**
 * Shared website crawl handler (Express + Vercel serverless).
 */
export async function handleCrawl(req, res) {
  const { url } = req.body ?? {};

  if (typeof url !== 'string' || !url.trim()) {
    res.status(400).json({ error: 'url is required' });
    return;
  }

  let normalizedUrl = url.trim();
  if (!/^https?:\/\//i.test(normalizedUrl)) {
    normalizedUrl = `https://${normalizedUrl}`;
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(normalizedUrl);
  } catch {
    res.status(400).json({ error: `"${url}" is not a valid URL` });
    return;
  }

  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    res.status(400).json({ error: 'Only http and https URLs are supported' });
    return;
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
      res.json({ url: normalizedUrl, error: `Upstream returned ${response.status}` });
      return;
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

    res.json({ url: normalizedUrl, title, text, colors, fetchedAt: new Date().toISOString(), truncated });
  } catch (error) {
    clearTimeout(timeout);
    const message = error instanceof Error ? error.message : 'Fetch failed';
    res.json({
      url: normalizedUrl,
      error: controller.signal.aborted ? 'Request timed out after 8 s' : message,
    });
  }
}
