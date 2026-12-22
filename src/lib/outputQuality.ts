import {
  ApprovalPackage,
  ClientOutputs,
  IdeasBoard,
  ResearchBoard,
  ScriptPackage,
  ScriptSeries,
  StepId,
  StrategyRecommendation,
  VisualDirection,
} from '../types';

export function getStrategyIssues(output?: StrategyRecommendation) {
  const issues: string[] = [];

  if (!output) {
    issues.push('Strategy recommendation is missing.');
    return issues;
  }

  if (!output.recommendedScriptLayout.trim()) issues.push('Recommended script layout is missing.');
  if (!output.recommendedContentStyle.trim()) issues.push('Recommended content style is missing.');
  if (!output.anglePriority.trim()) issues.push('Angle priority is missing.');
  if (!output.visualDirectionBias.trim()) issues.push('Visual direction bias is missing.');
  if (!output.rationale.trim()) issues.push('Strategy rationale is missing.');

  return issues;
}

export function getResearchIssues(output?: ResearchBoard) {
  const issues: string[] = [];

  if (!output) {
    issues.push('Research output is missing.');
    return issues;
  }

  if (!output.overview.trim()) issues.push('Research overview is missing.');
  if (output.whatsWorking.length < 3) issues.push('What is working now is incomplete.');
  if (output.whatsNotWorking.length < 3) issues.push('What is not working is incomplete.');
  if (output.competitorPatterns.length < 3) issues.push('Competitor patterns are incomplete.');
  if (output.algorithmSignals.length < 3) issues.push('Algorithm signals are incomplete.');
  if (output.contentAngles.length < 3) issues.push('Content angles are incomplete.');
  if (output.sources.length < 1) issues.push('Sources are missing.');

  return issues;
}

export function getIdeasIssues(output?: IdeasBoard) {
  const issues: string[] = [];

  if (!output) {
    issues.push('Idea bank is missing.');
    return issues;
  }

  if (!output.summary.trim()) issues.push('Ideas summary is missing.');
  if (output.ideas.length < 3) issues.push('Spot did not return enough video ideas.');
  if (!output.selectedIdeaId.trim()) issues.push('No video idea is selected.');

  return issues;
}

export function getScriptIssues(output?: ScriptPackage) {
  const issues: string[] = [];

  if (!output) {
    issues.push('Script package is missing.');
    return issues;
  }

  if (!output.selectedIdeaTitle.trim()) issues.push('Selected idea title is missing.');
  if (!output.scriptTitle.trim()) issues.push('Script title is missing.');
  if (!output.presenter.trim()) issues.push('Presenter is missing.');
  if (!output.targetLength.trim()) issues.push('Target length is missing.');
  if (!output.targetDurationSeconds) issues.push('Target duration is missing.');
  if (!output.spokenWordCount) issues.push('Spoken word count is missing.');
  if (!output.estimatedSpokenSeconds) issues.push('Estimated spoken runtime is missing.');
  if (output.durationFit !== 'fit') issues.push(`Script timing is ${output.durationFit}.`);
  if (!output.formatLens.trim()) issues.push('Format lens is missing.');
  if (!output.narrativeStructure.trim()) issues.push('Narrative structure is missing.');
  if (!output.hook.trim()) issues.push('Hook is missing.');
  if (output.readingGuide.length < 3) issues.push('Reading guide is incomplete.');
  if (output.sections.length < 4) issues.push('Script sections are incomplete.');
  if (output.sections.some((section) => !section.targetSeconds || !section.estimatedSpokenSeconds || !section.spokenWordCount)) {
    issues.push('Section timing analysis is incomplete.');
  }
  if (!output.cta.trim()) issues.push('CTA is missing.');
  if (output.overlayText.length < 4) issues.push('Overlay text is incomplete.');
  if (output.visualMoments.length < 2) issues.push('Visual moments are incomplete.');
  if (output.editingNotes.length < 2) issues.push('Editing notes are incomplete.');
  if (output.sourceAppendix.length < 2) issues.push('Source appendix is incomplete.');
  if (output.clipMap.length < 2) issues.push('Clip map is incomplete.');

  return issues;
}

export function getScriptSeriesIssues(series?: ScriptSeries) {
  if (!series) {
    return ['Script series is missing.'];
  }
  if (!series.combinedScript) {
    if (series.parts.length < series.partCount) {
      return [`Script parts still generating (${series.parts.length}/${series.partCount}).`];
    }
    return ['Combined script is not ready yet.'];
  }
  const issues = getScriptIssues(series.combinedScript).filter(
    (issue) =>
      !issue.includes('Overlay text is incomplete') &&
      !issue.includes('Clip map is incomplete') &&
      !issue.includes('Source appendix is incomplete'),
  );
  if (series.partCount < 2) {
    issues.push('Script series should include at least 2 parts.');
  }
  return issues;
}

export function getScriptPanelIssues(outputs: {
  script?: ScriptPackage;
  scriptSeries?: ScriptSeries;
}) {
  if (outputs.scriptSeries?.mode === 'series') {
    return getScriptSeriesIssues(outputs.scriptSeries);
  }
  return getScriptIssues(outputs.script);
}

export function getVisualIssues(output?: VisualDirection) {
  const issues: string[] = [];

  if (!output) {
    issues.push('Visual direction is missing.');
    return issues;
  }

  if (!output.thumbnailConcept.trim()) issues.push('Thumbnail concept is missing.');
  if (!output.prompt.trim()) issues.push('Thumbnail prompt is missing.');
  const variations = Array.isArray(output.variations) ? output.variations : [];
  const hasImage =
    variations.some((item) => item.displayImageDataUrl?.trim() || item.imageDataUrl?.trim()) ||
    Boolean(output.imageDataUrl.trim() || output.displayImageDataUrl?.trim());
  if (!hasImage) {
    issues.push('Thumbnail image is missing.');
  }
  const generatedOptions = variations.filter((item) => item.direction.trim());
  if (generatedOptions.length > 0 && generatedOptions.length < 3) {
    issues.push('Expected three thumbnail options; regenerate visuals if options are missing.');
  }
  const visualMoments = Array.isArray(output.visualMoments) ? output.visualMoments : [];
  const overlayStyleNotes = Array.isArray(output.overlayStyleNotes) ? output.overlayStyleNotes : [];
  if (visualMoments.length < 2) issues.push('Visual insert guidance is incomplete.');
  if (!output.brandApplication.trim()) issues.push('Brand application notes are missing.');
  if (overlayStyleNotes.length < 2) issues.push('Overlay style notes are incomplete.');

  return issues;
}

export function getPackageIssues(output?: ApprovalPackage) {
  const issues: string[] = [];

  if (!output) {
    issues.push('Approval package is missing.');
    return issues;
  }

  if (!output.title.trim()) issues.push('Package title is missing.');
  if (!output.executiveSummary.trim()) issues.push('Executive summary is missing.');
  if (!output.strategySummary.trim()) issues.push('Strategy summary is missing.');
  if (output.researchHighlights.length < 3) issues.push('Research highlights are incomplete.');
  if (!output.ideaSummary.trim()) issues.push('Idea summary is missing.');
  if (!output.scriptSummary.trim()) issues.push('Script summary is missing.');
  if (!output.visualSummary.trim()) issues.push('Visual summary is missing.');
  if (!output.editingSummary.trim()) issues.push('Editing summary is missing.');
  if (output.approvalChecklist.length < 3) issues.push('Approval checklist is incomplete.');

  return issues;
}

export function resolveRerunStartStep(step: StepId, outputs: ClientOutputs): StepId {
  if (step === 'research') {
    return 'research';
  }

  if (getResearchIssues(outputs.research).length > 0) {
    return 'research';
  }

  if (step === 'ideas') {
    return 'ideas';
  }

  if (getIdeasIssues(outputs.ideas).length > 0) {
    return 'ideas';
  }

  if (step === 'scripts') {
    return 'scripts';
  }

  if (getScriptPanelIssues(outputs).length > 0) {
    return 'scripts';
  }

  if (step === 'visuals') {
    return 'visuals';
  }

  if (getVisualIssues(outputs.visuals).length > 0) {
    return 'visuals';
  }

  return 'package';
}
