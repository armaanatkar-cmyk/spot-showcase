import { handleCrawl } from '../server/handlers/crawl.mjs';

export const config = {
  maxDuration: 30,
};

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: { message: 'Method not allowed' } });
    return;
  }
  await handleCrawl(req, res);
}
