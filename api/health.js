export default function handler(_req, res) {
  res.json({
    ok: true,
    hasApiKey: Boolean(process.env.OPENROUTER_API_KEY),
    runtime: process.env.VERCEL ? 'vercel' : 'node',
  });
}
