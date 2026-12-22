import { getAiProvider, toProviderBody } from '../aiProvider.mjs';

/**
 * Shared AI proxy handler (Vercel AI Gateway or OpenRouter) (Express + Vercel serverless).
 */
export async function handleOpenRouter(req, res) {
  const provider = getAiProvider();
  if (!provider) {
    res.status(503).json({
      error: {
        message: 'No AI key on the server. Set AI_GATEWAY_API_KEY or OPENROUTER_API_KEY.',
      },
    });
    return;
  }

  const isStream = req.body?.stream === true;
  const siteUrl =
    process.env.OPENROUTER_SITE_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:8787');

  try {
    const response = await fetch(provider.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${provider.apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': siteUrl,
        'X-Title': process.env.OPENROUTER_SITE_TITLE || 'Spot',
      },
      body: JSON.stringify(toProviderBody(provider, req.body)),
    });

    if (isStream && response.ok && response.body) {
      res.status(response.status);
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          res.write(decoder.decode(value, { stream: true }));
        }
      } finally {
        res.end();
      }
      return;
    }

    const responseText = await response.text();
    if (!response.ok) {
      console.error('AI upstream error', {
        status: response.status,
        body: responseText.slice(0, 2000),
      });
    }
    res.status(response.status);
    res.setHeader('Content-Type', 'application/json');
    res.send(responseText);
  } catch (error) {
    res.status(502).json({
      error: {
        message:
          error instanceof Error
            ? error.message
            : 'Proxy request to the AI provider failed.',
      },
    });
  }
}
