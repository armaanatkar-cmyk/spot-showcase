export function getOpenRouterApiKey() {
  return (process.env.OPENROUTER_API_KEY ?? '').trim();
}

export function hasOpenRouterApiKey() {
  return getOpenRouterApiKey().length > 0;
}
