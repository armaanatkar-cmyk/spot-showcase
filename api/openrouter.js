import { handleOpenRouter } from '../server/handlers/openrouter.mjs';

export const config = {
  maxDuration: 120,
  api: {
    bodyParser: {
      sizeLimit: '12mb',
    },
  },
};

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: { message: 'Method not allowed' } });
    return;
  }
  await handleOpenRouter(req, res);
}
