import { ScriptPackage } from '../types';

export function renderScriptDocument(output: ScriptPackage) {
  const sections = output.sections
    .map((section) => {
      const blocks = section.blocks
        .map((block) => `${block.label}\n${block.content}`)
        .join('\n\n');
      return `${section.id} ${section.title}\n${section.timeRange}\n\n${blocks}`;
    })
    .join('\n\n');

  const overlays = output.overlayText.length
    ? `\n\nOVERLAY TEXT\n${output.overlayText.map((item) => `${item.timestamp} ${item.text}`.trim()).join('\n')}`
    : '';
  const editingNotes = output.editingNotes.length
    ? `\n\nEDITING NOTES\n${output.editingNotes.map((item) => `- ${item}`).join('\n')}`
    : '';
  const clipMap = output.clipMap.length
    ? `\n\nCLIP MAP\n${output.clipMap.map((item) => `${item.title} ${item.timeRange} ${item.summary}`.trim()).join('\n')}`
    : '';

  return `${output.selectedIdeaTitle} | ${output.scriptTitle} | Presenter: ${output.presenter} | Target length: ${output.targetLength}\n\nFinal Script\n\n${sections}${overlays}${editingNotes}${clipMap}`.trim();
}
