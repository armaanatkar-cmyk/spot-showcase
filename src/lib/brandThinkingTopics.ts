import { BrandProfile } from '../types';

export type BrandTopicId =
  | 'sources'
  | 'identity'
  | 'tone'
  | 'audience'
  | 'visual'
  | 'differentiators'
  | 'synthesis';

export type BrandTopicView = {
  id: BrandTopicId;
  label: string;
  statusLine: string | null;
  findings: string[];
  isScanning: boolean;
};

const MAX_FINDING_CHARS = 108;

export const BRAND_TOPIC_ORDER: BrandTopicId[] = [
  'sources',
  'identity',
  'tone',
  'audience',
  'visual',
  'differentiators',
  'synthesis',
];

export const BRAND_TOPIC_LABELS: Record<BrandTopicId, string> = {
  sources: 'Sources',
  identity: 'What they do',
  tone: 'Tone',
  audience: 'Audience',
  visual: 'Visual style',
  differentiators: 'Differentiators',
  synthesis: 'Brand profile',
};

const LABEL_TO_TOPIC: Record<string, BrandTopicId> = {
  sources: 'sources',
  source: 'sources',
  website: 'sources',
  'what they do': 'identity',
  'what they sell': 'identity',
  product: 'identity',
  service: 'identity',
  company: 'identity',
  business: 'identity',
  tone: 'tone',
  'brand tone': 'tone',
  voice: 'tone',
  'tone & voice': 'tone',
  'tone and voice': 'tone',
  audience: 'audience',
  'target audience': 'audience',
  customers: 'audience',
  visual: 'visual',
  'visual style': 'visual',
  visuals: 'visual',
  design: 'visual',
  colors: 'visual',
  colour: 'visual',
  logo: 'visual',
  differentiator: 'differentiators',
  differentiators: 'differentiators',
  positioning: 'differentiators',
  synthesis: 'synthesis',
  profile: 'synthesis',
  summary: 'synthesis',
};

const KEYWORD_TOPIC: Array<{ id: BrandTopicId; pattern: RegExp }> = [
  { id: 'sources', pattern: /\b(website|crawl|page|url|homepage|reading your|looking at your brand images)\b/i },
  { id: 'identity', pattern: /\b(product|service|company|business|what they do|replace.*form|platform|tool)\b/i },
  { id: 'tone', pattern: /\b(tone|voice|communicat|witty|approachable|confident|informal|conversational)\b/i },
  { id: 'audience', pattern: /\b(audience|customer|client|serve|agencies|professionals|inbound)\b/i },
  { id: 'visual', pattern: /\b(visual|design|color|colour|logo|font|aesthetic|minimalist|look and feel)\b/i },
  {
    id: 'differentiators',
    pattern: /\b(differentiator|unique|stand out|apart|position|upgrade|unlike)\b/i,
  },
  {
    id: 'synthesis',
    pattern: /\b(profile|synthesis|pulling together|shaping|unified|coherent|observations into)\b/i,
  },
];

type TopicBuilder = {
  statusLine: string | null;
  findings: string[];
  isScanning: boolean;
  touched: boolean;
};

function emptyBuilders(): Record<BrandTopicId, TopicBuilder> {
  return {
    sources: { statusLine: null, findings: [], isScanning: false, touched: false },
    identity: { statusLine: null, findings: [], isScanning: false, touched: false },
    tone: { statusLine: null, findings: [], isScanning: false, touched: false },
    audience: { statusLine: null, findings: [], isScanning: false, touched: false },
    visual: { statusLine: null, findings: [], isScanning: false, touched: false },
    differentiators: { statusLine: null, findings: [], isScanning: false, touched: false },
    synthesis: { statusLine: null, findings: [], isScanning: false, touched: false },
  };
}

function stripMarkdown(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/^[-*•]\s*/, '')
    .replace(/^\d+\.\s*/, '')
    .trim();
}

export function splitFindingSentences(text: string): string[] {
  const cleaned = stripMarkdown(text);
  if (!cleaned) return [];

  const chunks = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const out: string[] = [];
  for (const chunk of chunks) {
    if (chunk.length <= MAX_FINDING_CHARS) {
      out.push(chunk);
      continue;
    }
    let rest = chunk;
    while (rest.length > MAX_FINDING_CHARS) {
      const slice = rest.slice(0, MAX_FINDING_CHARS);
      const breakAt = Math.max(slice.lastIndexOf(', '), slice.lastIndexOf(' '));
      const cut = breakAt > 40 ? breakAt : MAX_FINDING_CHARS;
      out.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }
    if (rest) out.push(rest);
  }
  return out;
}

function normalizeLabel(label: string): string {
  return label.toLowerCase().replace(/\s+/g, ' ').trim();
}

function topicFromLabel(label: string): BrandTopicId | null {
  const key = normalizeLabel(label);
  return LABEL_TO_TOPIC[key] ?? null;
}

function topicFromKeywords(line: string): BrandTopicId | null {
  for (const { id, pattern } of KEYWORD_TOPIC) {
    if (pattern.test(line)) return id;
  }
  return null;
}

function isSkipLine(line: string): boolean {
  return /^here'?s what i'?m pulling out/i.test(line.trim());
}

function isStatusLine(line: string): BrandTopicId | null {
  const lower = line.toLowerCase();
  if (/looking at your brand images|reading your website|couldn'?t read/i.test(lower)) {
    return 'sources';
  }
  if (/putting the brand profile|pulling together everything|building a coherent/i.test(lower)) {
    return 'synthesis';
  }
  if (/finished crawling|crawled/i.test(lower)) return 'sources';
  return null;
}

function parseLabeledLine(line: string): { topicId: BrandTopicId; text: string } | null {
  const labeled =
    line.match(/^\s*(?:[-*•]|\d+\.)\s*\*\*([^*]+)\*\*\s*[:\s—–-]+\s*(.+)/i) ??
    line.match(/^\s*\*\*([^*]+)\*\*\s*[:\s—–-]+\s*(.+)/i);
  if (!labeled) return null;

  const topicId = topicFromLabel(labeled[1]);
  if (!topicId) return null;
  const text = stripMarkdown(labeled[2]);
  if (!text) return null;
  return { topicId, text };
}

function pushFindings(builder: TopicBuilder, text: string) {
  const sentences = splitFindingSentences(text);
  for (const sentence of sentences) {
    if (!builder.findings.includes(sentence)) {
      builder.findings.push(sentence);
    }
  }
  builder.touched = true;
  builder.isScanning = false;
}

function applyProfileFindings(builders: Record<BrandTopicId, TopicBuilder>, profile: BrandProfile) {
  const map: Array<{ id: BrandTopicId; value: string }> = [
    { id: 'identity', value: profile.whatTheyDo },
    { id: 'tone', value: profile.toneAndVoice },
    { id: 'audience', value: profile.audience },
    { id: 'visual', value: profile.visualStyle },
    { id: 'differentiators', value: profile.differentiators },
    { id: 'synthesis', value: profile.summary },
  ];

  for (const { id, value } of map) {
    if (!value?.trim()) continue;
    pushFindings(builders[id], value);
    builders[id].isScanning = false;
  }

  if (profile.websiteInsights?.trim()) {
    pushFindings(builders.sources, profile.websiteInsights);
  }
}

export function buildBrandTopics(
  steps: string[],
  done: boolean,
  profile?: BrandProfile | null,
): BrandTopicView[] {
  const builders = emptyBuilders();
  let lastActiveTopic: BrandTopicId = 'sources';

  for (const raw of steps) {
    const line = raw.trim();
    if (!line || isSkipLine(line)) continue;

    const labeled = parseLabeledLine(line);
    if (labeled) {
      pushFindings(builders[labeled.topicId], labeled.text);
      lastActiveTopic = labeled.topicId;
      continue;
    }

    const statusTopic = isStatusLine(line);
    if (statusTopic) {
      const b = builders[statusTopic];
      b.statusLine = stripMarkdown(line);
      b.touched = true;
      b.isScanning = true;
      lastActiveTopic = statusTopic;
      continue;
    }

    const keywordTopic = topicFromKeywords(line) ?? lastActiveTopic;
    const plain = stripMarkdown(line);
    if (/\.{3}$|^\.\.\./.test(plain) || plain.endsWith('...')) {
      builders[keywordTopic].statusLine = plain;
      builders[keywordTopic].touched = true;
      builders[keywordTopic].isScanning = true;
      lastActiveTopic = keywordTopic;
      continue;
    }

    pushFindings(builders[keywordTopic], plain);
    lastActiveTopic = keywordTopic;
  }

  if (done && profile) {
    applyProfileFindings(builders, profile);
    for (const id of BRAND_TOPIC_ORDER) {
      builders[id].isScanning = false;
    }
  }

  return BRAND_TOPIC_ORDER.map((id) => {
    const b = builders[id];
    if (!b.touched && b.findings.length === 0) return null;
    return {
      id,
      label: BRAND_TOPIC_LABELS[id],
      statusLine: b.statusLine,
      findings: b.findings,
      isScanning: !done && b.isScanning && b.findings.length === 0,
    };
  }).filter((t): t is BrandTopicView => t !== null);
}
