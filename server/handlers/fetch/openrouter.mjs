import { resolveEnv } from './env.mjs';
import { jsonResponse } from './http.mjs';

/**
 * OpenRouter proxy — Fetch API (Cloudflare Pages Functions, etc.).
 */
export async function handleOpenRouterFetch(request, contextEnv = {}) {
  if (request.method !== 'POST') {
    return jsonResponse({ error: { message: 'Method not allowed' } }, 405);
  }

  const env = resolveEnv(contextEnv);
  if (!env.OPENROUTER_API_KEY) {
    return jsonResponse(
      { error: { message: 'OPENROUTER_API_KEY is missing on the server.' } },
      503,
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: { message: 'Invalid JSON body' } }, 400);
  }

  const isStream = body?.stream === true;
  const siteUrl = env.OPENROUTER_SITE_URL || 'https://spot.pages.dev';

  try {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': siteUrl,
        'X-Title': env.OPENROUTER_SITE_TITLE,
      },
      body: JSON.stringify(body),
    });

    if (isStream && response.ok && response.body) {
      return new Response(response.body, {
        status: response.status,
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
          'X-Accel-Buffering': 'no',
        },
      });
    }

    const responseText = await response.text();
    if (!response.ok) {
      console.error('OpenRouter upstream error', {
        status: response.status,
        body: responseText.slice(0, 2000),
      });
    }

    return new Response(responseText, {
      status: response.status,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    return jsonResponse(
      {
        error: {
          message:
            error instanceof Error
              ? error.message
              : 'Proxy request to OpenRouter failed.',
        },
      },
      502,
    );
  }
}
