import { handleCrawlFetch } from '../../server/handlers/fetch/crawl.mjs';

export function onRequestPost(context) {
  return handleCrawlFetch(context.request);
}
