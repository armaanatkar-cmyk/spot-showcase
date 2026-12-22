/**
 * Picks the AI provider. AI_GATEWAY_API_KEY (Vercel AI Gateway) wins;
 * otherwise OPENROUTER_API_KEY is used. Both speak the chat completions API.
 */
const GATEWAY_URL = 'https://ai-gateway.vercel.sh/v1/chat/completions';
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

// Model ids that are named differently on the gateway.
const GATEWAY_MODELS = {
  'anthropic/claude-opus-4.1': 'anthropic/claude-opus-4.5',
  'google/gemini-3-pro-image-preview': 'google/gemini-3-pro-image',
  'google/gemini-3.1-flash-image-preview': 'google/gemini-3.1-flash-image',
};

export function getAiProvider(env = process.env) {
  const gatewayKey = (env.AI_GATEWAY_API_KEY ?? '').trim();
  if (gatewayKey) return { name: 'gateway', url: GATEWAY_URL, apiKey: gatewayKey };
  const openRouterKey = (env.OPENROUTER_API_KEY ?? '').trim();
  if (openRouterKey) return { name: 'openrouter', url: OPENROUTER_URL, apiKey: openRouterKey };
  return null;
}

export function hasAiKey(env = process.env) {
  return getAiProvider(env) !== null;
}

export function toProviderBody(provider, body = {}) {
  if (provider.name !== 'gateway') return body;
  // `plugins` and `image_config` are OpenRouter-only fields.
  const { plugins: _plugins, image_config: imageConfig, ...rest } = body;
  const out = { ...rest, model: GATEWAY_MODELS[rest.model] ?? rest.model };
  if (imageConfig?.aspect_ratio) {
    out.providerOptions = {
      google: {
        imageConfig: {
          aspectRatio: imageConfig.aspect_ratio,
          ...(imageConfig.image_size ? { imageSize: imageConfig.image_size } : {}),
        },
      },
    };
  }
  return out;
}
