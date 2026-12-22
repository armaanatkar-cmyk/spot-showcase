export default function handler(_req, res) {
  res.json({
    ok: true,
    hasApiKey: Boolean(process.env.AI_GATEWAY_API_KEY || process.env.OPENROUTER_API_KEY),
    runtime: process.env.VERCEL ? 'vercel' : 'node',
  });
}
