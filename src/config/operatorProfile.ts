export const OPERATOR_PROFILE = {
  voice: ['sharp', 'clear', 'intentional', 'premium'],
  standards: [
    'no generic hooks',
    'no filler sentences',
    'must have a strong angle',
    'must feel human — not AI-generated',
  ],
  dislikes: [
    'corporate tone',
    'cheesy language',
    'overhyped claims',
    'starting with a question',
    "saying 'in today's world' or 'in today's landscape'",
    'bullet-point scripts',
    'using the word "delve"',
    'vague openings that could apply to any brand',
  ],
  approvedPatterns: [
    'challenge a belief in the first 3 seconds',
    'use a specific number or stat early if available',
    'end with a single clear action, not multiple options',
    'write like a human talking, not a copywriter performing',
    'name the real cost of the problem before offering the solution',
  ],
} as const;

export type OperatorProfile = typeof OPERATOR_PROFILE;
