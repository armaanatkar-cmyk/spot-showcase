type OpenRouterRole = 'system' | 'user' | 'assistant';

export type OpenRouterTextPart = { type: 'text'; text: string };
export type OpenRouterImagePart = { type: 'image_url'; image_url: { url: string } };
export type OpenRouterMessageContent = string | Array<OpenRouterTextPart | OpenRouterImagePart>;

export type OpenRouterMessage = {
  role: OpenRouterRole;
  content: OpenRouterMessageContent;
};

type JsonSchema = {
  name: string;
  schema: Record<string, unknown>;
};

type OpenRouterPayload = {
  model: string;
  messages: OpenRouterMessage[];
  temperature?: number;
  max_completion_tokens?: number;
  verbosity?: 'low' | 'medium' | 'high' | 'max';
  response_format?: Record<string, unknown>;
  plugins?: Array<Record<string, unknown>>;
  modalities?: Array<'text' | 'image' | 'audio'>;
  image_config?: Record<string, unknown>;
  stream?: boolean;
  thinking?: { type: 'enabled'; budget_tokens: number };
  tools?: Array<Record<string, unknown>>;
  tool_choice?: 'auto' | 'none' | 'required' | Record<string, unknown>;
};

type OpenRouterImage = {
  type?: string;
  image_url?: {
    url?: string;
  };
  imageUrl?: {
    url?: string;
  };
};

type OpenRouterToolCall = {
  id?: string;
  type?: string;
  function?: {
    name?: string;
    arguments?: string;
  };
};

type OpenRouterResponse = {
  error?: {
    message?: string;
  };
  choices?: Array<{
    message?: {
      content?: string | Array<{ type?: string; text?: string }>;
      images?: OpenRouterImage[];
      tool_calls?: OpenRouterToolCall[];
    };
  }>;
};

export function isOpenRouterModelUnavailableError(error: unknown) {
  if (!(error instanceof FriendlyPipelineError)) {
    return false;
  }

  const technicalMessage = error.technicalMessage?.toLowerCase() ?? '';
  if (!technicalMessage) {
    return false;
  }

  return (
    technicalMessage.includes('no endpoints found') ||
    technicalMessage.includes('not a valid model') ||
    technicalMessage.includes('is not a valid model id')
  );
}

export class FriendlyPipelineError extends Error {
  public readonly publicMessage: string;
  public readonly technicalMessage?: string;

  constructor(publicMessage: string, technicalMessage?: string) {
    super(publicMessage);
    this.name = 'FriendlyPipelineError';
    this.publicMessage = publicMessage;
    this.technicalMessage = technicalMessage;
  }
}

const OPENROUTER_PROXY_URL = '/api/openrouter';

export async function requestStructuredObject<T>(
  payload: Omit<OpenRouterPayload, 'stream'>,
  schema: JsonSchema,
): Promise<T> {
  const structuredPayload: OpenRouterPayload = {
    ...payload,
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: schema.name,
        strict: true,
        schema: schema.schema,
      },
    },
    plugins: [...(payload.plugins ?? []), { id: 'response-healing' }],
    stream: false,
  };

  const runStructuredRequest = async () => {
    const response = await requestOpenRouter(structuredPayload);
    return parseJsonContent<T>(extractTextContent(response));
  };

  try {
    return await runStructuredRequest();
  } catch (error) {
    let nextError = error;

    if (shouldRetryStructuredRequest(error)) {
      try {
        return await runStructuredRequest();
      } catch (retryError) {
        nextError = retryError;
      }
    }

    if (!supportsLooseJsonFallback(nextError) && !supportsLooseJsonRecovery(nextError)) {
      throw nextError;
    }

    const fallbackPayload: OpenRouterPayload = {
      ...payload,
      messages: [
        ...payload.messages,
        {
          role: 'user',
          content:
            'Return JSON only. Do not wrap it in markdown. Follow the agreed schema exactly.',
        },
      ],
      stream: false,
    };

    const response = await requestOpenRouter(fallbackPayload);
    return parseJsonContent<T>(extractTextContent(response));
  }
}

export async function requestText(payload: Omit<OpenRouterPayload, 'stream'>) {
  const response = await requestOpenRouter({
    ...payload,
    stream: false,
  });

  return extractTextContent(response);
}

export async function requestTextStream(
  payload: Omit<OpenRouterPayload, 'stream'>,
  onChunk: (chunk: string) => void,
): Promise<string> {
  const response = await fetch(OPENROUTER_PROXY_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...payload, stream: true }),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => null) as { error?: { message?: string } } | null;
    throw translateApiError(response.status, data?.error?.message);
  }

  if (!response.body) {
    throw new FriendlyPipelineError('The streaming response had no body.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let accumulated = '';
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed === 'data: [DONE]') continue;
      if (!trimmed.startsWith('data: ')) continue;
      try {
        const json = JSON.parse(trimmed.slice(6)) as { choices?: Array<{ delta?: { content?: string } }> };
        const delta = json.choices?.[0]?.delta?.content;
        if (typeof delta === 'string' && delta) {
          accumulated += delta;
          onChunk(delta);
        }
      } catch {
        // skip malformed chunk
      }
    }
  }

  if (!accumulated.trim()) {
    throw new FriendlyPipelineError('The streaming response returned empty content.');
  }

  return accumulated;
}

export function extractToolCall(response: OpenRouterResponse): { name: string; arguments: Record<string, string> } | null {
  const toolCalls = response.choices?.[0]?.message?.tool_calls;
  if (!toolCalls?.length) return null;
  const first = toolCalls[0];
  const name = first.function?.name;
  if (!name) return null;
  let args: Record<string, string> = {};
  try {
    args = JSON.parse(first.function?.arguments ?? '{}') as Record<string, string>;
  } catch {
    args = {};
  }
  return { name, arguments: args };
}

export async function requestImage(payload: Omit<OpenRouterPayload, 'stream'>) {
  const response = await requestOpenRouter({
    ...payload,
    stream: false,
  });

  const choice = response.choices?.[0]?.message;
  const images = choice?.images ?? [];
  const firstImage = images[0];
  const imageDataUrl = firstImage?.image_url?.url ?? firstImage?.imageUrl?.url;

  if (!imageDataUrl) {
    throw new FriendlyPipelineError(
      'The thumbnail model returned direction, but not a render. Please rerun the thumbnail step.',
    );
  }

  return {
    text: extractOptionalTextContent(response),
    imageDataUrl,
  };
}

export async function requestOpenRouterRaw(payload: OpenRouterPayload): Promise<OpenRouterResponse> {
  return requestOpenRouter(payload);
}

async function requestOpenRouter(payload: OpenRouterPayload): Promise<OpenRouterResponse> {
  let response: Response;
  try {
    response = await fetch(OPENROUTER_PROXY_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
  } catch (error) {
    const technical = error instanceof Error ? error.message : String(error);
    const lower = technical.toLowerCase();
    if (
      lower.includes('aborted') ||
      lower.includes('timeout') ||
      lower.includes('timed out') ||
      lower.includes('econnreset')
    ) {
      throw new FriendlyPipelineError(
        'This step timed out before the model finished. Rerun it — Ideas and scripts can take up to a couple of minutes.',
        technical,
      );
    }
    throw new FriendlyPipelineError(
      'Spot could not reach the AI API. Locally, run `npm run dev`. On Cloudflare Pages, set OPENROUTER_API_KEY in project settings and redeploy (see CLOUDFLARE_MIGRATION.md).',
      technical,
    );
  }

  const data = (await response.json().catch(() => null)) as OpenRouterResponse | null;
  const upstreamMessage = data?.error?.message;

  if (!response.ok) {
    throw translateApiError(response.status, upstreamMessage);
  }

  if (upstreamMessage) {
    throw translateApiError(400, upstreamMessage);
  }

  if (!data?.choices?.length) {
    throw new FriendlyPipelineError(
      'OpenRouter returned an empty response, so this step could not finish.',
      upstreamMessage,
    );
  }

  return data;
}

function extractTextContent(data: OpenRouterResponse) {
  const content = data.choices?.[0]?.message?.content;

  if (typeof content === 'string') {
    return content.trim();
  }

  if (Array.isArray(content)) {
    return content
      .map((part) => part.text ?? '')
      .join('\n')
      .trim();
  }

  throw new FriendlyPipelineError(
    'The model response was incomplete, so Spot could not format this step cleanly.',
  );
}

function extractOptionalTextContent(data: OpenRouterResponse) {
  const content = data.choices?.[0]?.message?.content;

  if (typeof content === 'string') {
    return content.trim();
  }

  if (Array.isArray(content)) {
    return content
      .map((part) => part.text ?? '')
      .join('\n')
      .trim();
  }

  return '';
}

function parseJsonContent<T>(content: string): T {
  const candidate = extractJsonCandidate(stripCodeFence(content));

  try {
    return JSON.parse(candidate) as T;
  } catch (error) {
    try {
      return JSON.parse(jsonrepair(candidate)) as T;
    } catch (repairError) {
      throw new FriendlyPipelineError(
        'The model returned a malformed structured response. Please rerun this step.',
        repairError instanceof Error ? repairError.message : undefined,
      );
    }
  }
}

function stripCodeFence(content: string) {
  return content
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
}

function extractJsonCandidate(content: string) {
  const trimmed = content.trim();
  const firstObject = trimmed.indexOf('{');
  const lastObject = trimmed.lastIndexOf('}');
  const firstArray = trimmed.indexOf('[');
  const lastArray = trimmed.lastIndexOf(']');

  const objectSpanValid = firstObject !== -1 && lastObject !== -1 && lastObject > firstObject;
  const arraySpanValid = firstArray !== -1 && lastArray !== -1 && lastArray > firstArray;

  if (objectSpanValid && (!arraySpanValid || firstObject < firstArray)) {
    return trimmed.slice(firstObject, lastObject + 1);
  }

  if (arraySpanValid) {
    return trimmed.slice(firstArray, lastArray + 1);
  }

  return trimmed;
}

function supportsLooseJsonFallback(error: unknown) {
  return (
    error instanceof FriendlyPipelineError &&
    Boolean(
      error.technicalMessage?.toLowerCase().includes('response_format') ||
        error.technicalMessage?.toLowerCase().includes('json_schema') ||
        error.technicalMessage?.toLowerCase().includes('unsupported') ||
        error.technicalMessage?.toLowerCase().includes('schema') ||
        error.technicalMessage?.toLowerCase().includes('provider'),
    )
  );
}

function supportsLooseJsonRecovery(error: unknown) {
  return (
    error instanceof FriendlyPipelineError &&
    Boolean(
      error.publicMessage.toLowerCase().includes('empty response') ||
        error.publicMessage.toLowerCase().includes('incomplete') ||
        error.publicMessage.toLowerCase().includes('malformed structured response'),
    )
  );
}

function shouldRetryStructuredRequest(error: unknown) {
  if (!(error instanceof FriendlyPipelineError)) {
    return false;
  }

  const publicMessage = error.publicMessage.toLowerCase();
  const technicalMessage = error.technicalMessage?.toLowerCase() ?? '';

  return (
    publicMessage.includes('empty response') ||
    publicMessage.includes('incomplete') ||
    technicalMessage.includes('timeout') ||
    technicalMessage.includes('overloaded') ||
    technicalMessage.includes('provider') ||
    technicalMessage.includes('upstream')
  );
}

function translateApiError(status: number, message?: string) {
  const normalized = message?.toLowerCase() ?? '';

  if (status === 400 && normalized.includes('response_format')) {
    return new FriendlyPipelineError(
      'This model rejected the structured response format, so Spot is switching to a safer fallback.',
      message,
    );
  }

  if (
    status === 400 &&
    (normalized.includes('not a valid model') || normalized.includes('no endpoints found'))
  ) {
    return new FriendlyPipelineError(
      'The selected model is unavailable on OpenRouter. Spot will try a fallback model when possible.',
      message,
    );
  }

  if (status === 400) {
    return new FriendlyPipelineError(
      'OpenRouter could not process that request. Please rerun the step in a moment.',
      message,
    );
  }

  if (status === 413 || normalized.includes('payloadtoolarge') || normalized.includes('entity too large')) {
    return new FriendlyPipelineError(
      'The brand images are too large for the server to send in one request. Try fewer or smaller images (Spot compresses them automatically on upload).',
      message,
    );
  }

  if (status === 404) {
    if (normalized.includes('no endpoints found')) {
      return new FriendlyPipelineError(
        'The selected model has no OpenRouter provider right now. Spot will try a fallback model when possible.',
        message,
      );
    }
    if (normalized.includes('cannot post') || normalized.includes('<!doctype')) {
      return new FriendlyPipelineError(
        'Spot could not reach the AI API. Deploy Cloudflare Pages Functions (`functions/api/`) and set OPENROUTER_API_KEY (see CLOUDFLARE_MIGRATION.md).',
        message,
      );
    }
    return new FriendlyPipelineError(
      'Spot could not reach the OpenRouter API. Confirm OPENROUTER_API_KEY is set on the server and `/api/openrouter` is deployed.',
      message,
    );
  }

  if (status === 422) {
    return new FriendlyPipelineError(
      'The selected model is not compatible with this step configuration. Choose a different model and rerun.',
      message,
    );
  }

  if (status === 401) {
    return new FriendlyPipelineError(
      'The server could not authenticate with OpenRouter. Double-check the server-side API key.',
      message,
    );
  }

  if (status === 503) {
    return new FriendlyPipelineError(
      'The backend proxy is not configured yet. Add OPENROUTER_API_KEY to the server .env file.',
      message,
    );
  }

  if (status === 402) {
    return new FriendlyPipelineError(
      'The OpenRouter account needs billing attention before Spot can continue.',
      message,
    );
  }

  if (status === 408 || status === 504) {
    return new FriendlyPipelineError(
      'That model timed out before finishing. Rerun the step to try again.',
      message,
    );
  }

  if (status === 429) {
    return new FriendlyPipelineError(
      'Spot hit the current OpenRouter rate limit. Wait a moment, then rerun the step.',
      message,
    );
  }

  if (status >= 500) {
    return new FriendlyPipelineError(
      'OpenRouter had a temporary server issue. The step is safe to rerun.',
      message,
    );
  }

  return new FriendlyPipelineError(
    'Something interrupted the model request. Please rerun the step.',
    message,
  );
}
import { jsonrepair } from 'jsonrepair';
