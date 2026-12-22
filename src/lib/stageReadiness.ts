import { ClientWorkspace, ClientOutputs, StepId } from '../types';

export function hasResearchFoundation(outputs: ClientOutputs): boolean {
  return Boolean(
    outputs.extract && outputs.strategy && outputs.research && outputs.thinkingChain,
  );
}

export function hasStageArtifacts(client: ClientWorkspace, stage: StepId): boolean {
  switch (stage) {
    case 'research':
      return hasResearchFoundation(client.outputs);
    case 'ideas':
      return Boolean(client.outputs.ideas?.ideas.length);
    case 'scripts':
      return Boolean(
        client.outputs.script?.sections.length ||
          client.outputs.scriptSeries?.combinedScript?.sections.length,
      );
    case 'visuals':
      return Boolean(client.outputs.visuals?.variations?.length || client.outputs.visuals?.imageDataUrl);
    case 'package':
      return Boolean(client.outputs.package);
    default:
      return true;
  }
}

export function stageArtifactFailureMessage(stage: StepId): string {
  switch (stage) {
    case 'research':
      return 'Research finished but the strategy and research outputs did not save. Run research again.';
    case 'ideas':
      return 'Ideas finished but no concepts were saved. Try generating ideas again.';
    case 'scripts':
      return 'Script generation finished but no script was saved. Try running the script stage again.';
    case 'visuals':
      return 'Visuals finished but no thumbnail was saved. Try the visuals stage again.';
    case 'package':
      return 'Packaging finished but the delivery bundle did not save. Try package again.';
    default:
      return 'This stage finished but its outputs are missing. Try running it again.';
  }
}

export function getStageReadiness(client: ClientWorkspace, stage: StepId): { ready: boolean; message?: string } {
  const hasFoundation = hasResearchFoundation(client.outputs);
  const hasBriefContext = Boolean(
    client.brief.briefSnapshot.trim() ||
      client.brief.pastedContext.trim() ||
      client.brief.clientName.trim() ||
      client.brief.product.trim() ||
      client.brief.briefFileMeta,
  );

  if (stage === 'research') {
    return hasBriefContext
      ? { ready: true }
      : { ready: false, message: 'Add a brief or a little client context before running research.' };
  }

  if (stage === 'ideas') {
    return hasFoundation
      ? { ready: true }
      : { ready: false, message: 'Run research first so Spot can build the foundation before generating ideas.' };
  }

  if (stage === 'scripts') {
    if (!hasFoundation) {
      return { ready: false, message: 'Run research first so Spot has the strategy foundation for the script.' };
    }
    if (!client.outputs.ideas) {
      return { ready: false, message: 'Generate or select an idea first before writing the script.' };
    }
    return { ready: true };
  }

  if (stage === 'visuals') {
    if (!client.outputs.strategy) {
      return { ready: false, message: 'Run research first so Spot has strategy before generating visuals.' };
    }
    if (!client.outputs.script) {
      return { ready: false, message: 'Generate the script before generating the thumbnail and visuals.' };
    }
    return { ready: true };
  }

  if (!hasFoundation && !client.outputs.script && !client.outputs.visuals && !client.outputs.ideas) {
    return { ready: false, message: 'Run research first so Spot has something real to package.' };
  }

  return { ready: true };
}
