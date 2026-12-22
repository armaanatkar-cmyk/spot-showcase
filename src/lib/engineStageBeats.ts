import { StepId } from '../types';

export const ENGINE_STAGE_BEATS: Record<StepId, string[]> = {
  research: [
    'Searching live web data for your platform…',
    "Analyzing what's working right now…",
    'Scanning competitor content patterns…',
    'Identifying algorithm signals…',
    'Pulling the strongest content angles…',
  ],
  ideas: [
    'Thinking through the brief…',
    "Finding angles your ICP hasn't seen before…",
    'Building out the strongest concepts…',
    'Checking each idea against platform behavior…',
    'Selecting the best idea to lead with…',
  ],
  scripts: [
    'Reading through the selected idea…',
    'Writing the hook — the first 5 seconds…',
    'Building out the full dialogue…',
    'Adding B-roll cues and delivery notes…',
    'Finishing the CTA and editing notes…',
  ],
  visuals: [
    'Reading the script for visual moments…',
    'Building the thumbnail concept…',
    'Generating the image…',
    'Applying brand direction…',
    'Finalising the visual direction…',
  ],
  package: [
    'Pulling everything together…',
    'Writing the executive summary…',
    'Building the approval checklist…',
    'Finalising the client-facing package…',
  ],
};

export const ENGINE_STAGE_ACTIVITY_LABEL: Record<StepId, string> = {
  research: 'Researching',
  ideas: 'Generating ideas',
  scripts: 'Writing script',
  visuals: 'Generating visuals',
  package: 'Building package',
};
