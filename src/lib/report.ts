import { ClientWorkspace } from '../types';

export function downloadClientPackage(client: ClientWorkspace, projectTitle?: string) {
  const html = buildClientPackageHtml(client);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = `spot-${slugify(projectTitle || client.title || client.brief.clientName || 'client')}-package.html`;
  link.click();

  URL.revokeObjectURL(url);
}

function buildClientPackageHtml(client: ClientWorkspace) {
  const generatedAt = new Date().toLocaleString();
  const packageTitle = client.outputs.package?.title || `${client.title} approval package`;

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(packageTitle)}</title>
    <style>
      :root {
        color-scheme: light;
        --bg: #f7f1e8;
        --surface: #fffaf4;
        --surface-strong: #fffdf9;
        --ink: #231710;
        --muted: #6b5a48;
        --line: #e6d2c2;
        --accent: #d99056;
        --accent-soft: rgba(217, 144, 86, 0.12);
        --shadow: 0 18px 45px rgba(35, 23, 16, 0.08);
      }

      * {
        box-sizing: border-box;
      }

      body {
        margin: 0;
        font-family: "Inter", "Segoe UI", sans-serif;
        background:
          radial-gradient(circle at top left, rgba(240, 192, 96, 0.16), transparent 22%),
          linear-gradient(180deg, #f9f3ea 0%, #f5ebe0 100%);
        color: var(--ink);
      }

      main {
        width: min(980px, calc(100vw - 40px));
        margin: 0 auto;
        padding: 28px 0 64px;
      }

      .hero {
        padding: 28px;
        border: 1px solid var(--line);
        border-radius: 32px;
        background: var(--surface-strong);
        box-shadow: var(--shadow);
      }

      .hero-top {
        display: flex;
        align-items: center;
        gap: 14px;
      }

      .badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 38px;
        height: 38px;
        border-radius: 999px;
        background: linear-gradient(135deg, #efc67b, #cf8450);
        color: white;
        font-weight: 700;
        letter-spacing: 0.08em;
        font-size: 12px;
      }

      .eyebrow {
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.18em;
        text-transform: uppercase;
        color: var(--muted);
      }

      h1 {
        margin: 16px 0 8px;
        font-size: clamp(32px, 4vw, 44px);
        line-height: 1.05;
      }

      .subtle {
        margin: 0;
        color: var(--muted);
        line-height: 1.7;
      }

      .tag-row {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        margin-top: 22px;
      }

      .tag {
        display: inline-flex;
        align-items: center;
        padding: 8px 12px;
        border-radius: 999px;
        border: 1px solid var(--line);
        background: var(--surface);
        color: var(--muted);
        font-size: 12px;
        font-weight: 600;
      }

      .section {
        margin-top: 22px;
        padding: 22px 24px;
        border-radius: 28px;
        border: 1px solid var(--line);
        background: rgba(255, 250, 244, 0.9);
        box-shadow: var(--shadow);
        break-inside: avoid;
      }

      .section h2 {
        margin: 0 0 14px;
        font-size: 20px;
      }

      .grid {
        display: grid;
        gap: 16px;
      }

      .grid.two {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .card {
        padding: 16px 18px;
        border-radius: 22px;
        border: 1px solid var(--line);
        background: var(--surface);
      }

      .card h3,
      .card h4 {
        margin: 0 0 10px;
        font-size: 14px;
      }

      .label {
        margin: 0 0 8px;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.16em;
        text-transform: uppercase;
        color: var(--muted);
      }

      p,
      li {
        margin: 0;
        font-size: 14px;
        line-height: 1.75;
      }

      .stack {
        display: grid;
        gap: 14px;
      }

      ul {
        margin: 0;
        padding-left: 18px;
      }

      .script-section {
        padding: 18px;
        border-radius: 24px;
        border: 1px solid var(--line);
        background: var(--surface);
      }

      .script-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 14px;
      }

      .pill {
        padding: 6px 10px;
        border-radius: 999px;
        background: var(--accent-soft);
        color: #9a5e33;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.12em;
        text-transform: uppercase;
      }

      .block {
        margin-top: 10px;
        padding: 14px 16px;
        border-radius: 18px;
        border: 1px solid var(--line);
        background: #fff;
      }

      .block-label {
        margin: 0 0 8px;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.14em;
        text-transform: uppercase;
        color: var(--muted);
      }

      .thumb {
        overflow: hidden;
        border-radius: 24px;
        border: 1px solid var(--line);
        background: #fff;
      }

      .thumb img {
        display: block;
        width: 100%;
        max-height: 420px;
        object-fit: cover;
      }

      .footer-note {
        margin-top: 16px;
        font-size: 12px;
        color: var(--muted);
      }

      @media print {
        body {
          background: white;
        }

        main {
          width: 100%;
          padding: 0;
        }

        .hero,
        .section {
          box-shadow: none;
        }
      }

      @media (max-width: 720px) {
        main {
          width: min(100vw - 24px, 980px);
          padding-top: 12px;
        }

        .hero,
        .section {
          padding: 18px;
          border-radius: 24px;
        }

        .grid.two {
          grid-template-columns: 1fr;
        }

        .script-header {
          flex-direction: column;
        }
      }
    </style>
  </head>
  <body>
    <main>
      <section class="hero">
        <div class="hero-top">
          <div class="badge">SPOT</div>
          <div>
            <p class="eyebrow">Creative Production Package</p>
            <p class="subtle">Generated ${escapeHtml(generatedAt)} for ${escapeHtml(client.brief.clientName || client.title)}</p>
          </div>
        </div>
        <h1>${escapeHtml(packageTitle)}</h1>
        <p class="subtle">${escapeHtml(client.outputs.package?.executiveSummary || 'Spot packaged the current strategy, script, overlays, and thumbnail direction into a printable working document.')}</p>
        <div class="tag-row">
          ${renderTags([
            client.brief.targetPlatform,
            client.brief.videoFormat,
            client.brief.targetLength,
            client.brief.businessObjective,
            client.brief.industry,
          ])}
        </div>
        <p class="footer-note">Tip: open this file in your browser and use Print → Save as PDF if you want a PDF copy.</p>
      </section>

      ${renderBriefSection(client)}
      ${renderStrategySection(client)}
      ${renderResearchSection(client)}
      ${renderIdeasSection(client)}
      ${renderScriptSection(client)}
      ${renderVisualSection(client)}
      ${renderPackageSection(client)}
    </main>
  </body>
</html>`;
}

function renderBriefSection(client: ClientWorkspace) {
  return renderSection('Client briefing', `
    <div class="grid two">
      ${renderMetricCard('Client', client.brief.clientName || client.title)}
      ${renderMetricCard('Product', client.brief.product)}
      ${renderMetricCard('Industry', client.brief.industry)}
      ${renderMetricCard('Objective', client.brief.businessObjective)}
      ${renderMetricCard('ICP', client.brief.icp)}
      ${renderMetricCard('Pain points', client.brief.keyPainPoints)}
      ${renderMetricCard('Visual preferences', client.brief.visualPreferences)}
      ${renderMetricCard('Editing style', client.brief.editingStyle)}
    </div>
    ${client.brief.constraints ? renderParagraphBlock('Constraints', client.brief.constraints) : ''}
    ${client.brief.pastedContext ? renderParagraphBlock('Additional context', client.brief.pastedContext) : ''}
  `);
}

function renderStrategySection(client: ClientWorkspace) {
  if (!client.outputs.strategy && !client.outputs.thinkingChain) {
    return '';
  }

  return renderSection('Strategy', `
    <div class="stack">
      ${renderParagraphBlock('Summary', client.outputs.thinkingChain?.strategySummary || client.outputs.strategy?.rationale || '')}
      ${client.outputs.strategy ? `
        <div class="grid two">
          ${renderMetricCard('Script layout', client.outputs.strategy.recommendedScriptLayout)}
          ${renderMetricCard('Content style', client.outputs.strategy.recommendedContentStyle)}
          ${renderMetricCard('Priority angle', client.outputs.strategy.anglePriority)}
          ${renderMetricCard('Platform playbook', client.outputs.strategy.platformPlaybook)}
        </div>
      ` : ''}
      ${client.outputs.thinkingChain?.insightSynthesis ? renderParagraphBlock('Insight synthesis', client.outputs.thinkingChain.insightSynthesis) : ''}
    </div>
  `);
}

function renderResearchSection(client: ClientWorkspace) {
  const research = client.outputs.research;
  if (!research) return '';

  return renderSection('Research board', `
    ${renderParagraphBlock('Overview', research.overview)}
    <div class="grid two">
      ${renderListCard('What is working', research.whatsWorking)}
      ${renderListCard('What is not working', research.whatsNotWorking)}
      ${renderListCard('Competitor patterns', research.competitorPatterns)}
      ${renderListCard('Algorithm signals', research.algorithmSignals)}
      ${renderListCard('Angles', research.contentAngles)}
      ${renderListCard('Keywords', research.keywords)}
    </div>
    ${renderListCard('Sources', research.sources.map((source) => `${source.title} — ${source.url}`))}
  `);
}

function renderIdeasSection(client: ClientWorkspace) {
  const ideas = client.outputs.ideas;
  if (!ideas) return '';

  return renderSection('Ideas', `
    ${renderParagraphBlock('Summary', ideas.summary)}
    <div class="stack">
      ${ideas.ideas.map((idea, index) => `
        <div class="card">
          <p class="label">Idea ${index + 1}${ideas.selectedIdeaId === idea.id ? ' · selected' : ''}</p>
          <h3>${escapeHtml(idea.title)}</h3>
          <p>${escapeHtml(idea.angle)}</p>
          <div class="stack" style="margin-top: 12px;">
            ${renderMiniField('Hook', idea.hook)}
            ${renderMiniField('Why it works', idea.whyItWorks)}
            ${renderMiniField('Conversion path', idea.conversionPath)}
            ${renderMiniField('Platform fit', idea.platformFit)}
          </div>
        </div>
      `).join('')}
    </div>
  `);
}

function renderScriptSection(client: ClientWorkspace) {
  const script = client.outputs.script;
  if (!script) return '';

  return renderSection('Script package', `
    <div class="grid two">
      ${renderMetricCard('Script title', script.scriptTitle)}
      ${renderMetricCard('Presenter', script.presenter)}
      ${renderMetricCard('Target length', script.targetLength)}
      ${renderMetricCard('CTA', script.cta)}
    </div>
    ${renderParagraphBlock('Hook', script.hook)}
    ${renderParagraphBlock('Narrative structure', script.narrativeStructure)}
    ${renderListCard('Reading guide', script.readingGuide.map((item) => `${item.cue}: ${item.meaning}`))}
    <div class="stack">
      ${script.sections.map((section) => `
        <div class="script-section">
          <div class="script-header">
            <div>
              <p class="label">${escapeHtml(section.id)}</p>
              <h3 style="margin: 0;">${escapeHtml(section.title)}</h3>
            </div>
            <span class="pill">${escapeHtml(section.timeRange)}</span>
          </div>
          ${section.blocks.map((block) => `
            <div class="block">
              <p class="block-label">${escapeHtml(block.label)}</p>
              <p>${escapeHtml(block.content)}</p>
            </div>
          `).join('')}
        </div>
      `).join('')}
    </div>
    <div class="grid two">
      ${renderListCard('Overlay pack', script.overlayText.map((item) => `${item.timestamp} · ${item.text}`))}
      ${renderListCard('Editing notes', script.editingNotes)}
      ${renderListCard('Visual moments', script.visualMoments)}
      ${renderListCard('Clip map', script.clipMap.map((item) => `${item.title} · ${item.timeRange} · ${item.summary}`))}
    </div>
  `);
}

function renderVisualSection(client: ClientWorkspace) {
  const visuals = client.outputs.visuals;
  if (!visuals) return '';

  const thumbOptions = Array.isArray(visuals.variations) && visuals.variations.length
    ? visuals.variations
    : [{ displayImageDataUrl: visuals.displayImageDataUrl, imageDataUrl: visuals.imageDataUrl, label: 'Selected' }];

  return renderSection('Thumbnail direction', `
    ${thumbOptions.some((item) => item.displayImageDataUrl || item.imageDataUrl) ? `
      <div class="grid three" style="margin-bottom: 16px;">
        ${thumbOptions.map((item) => `
          <div class="thumb">
            <img src="${escapeAttribute(item.displayImageDataUrl || item.imageDataUrl || '')}" alt="${escapeAttribute(item.label || 'Thumbnail')}" />
          </div>
        `).join('')}
      </div>
    ` : ''}
    <div class="stack" style="margin-top: 16px;">
      ${renderParagraphBlock('Thumbnail concept', visuals.thumbnailConcept)}
      ${renderParagraphBlock('Caption', visuals.caption)}
      ${renderParagraphBlock('Brand application', visuals.brandApplication)}
      ${renderParagraphBlock('Prompt', visuals.prompt)}
      <div class="grid two">
        ${renderListCard('Overlay style notes', visuals.overlayStyleNotes)}
        ${renderListCard('Applied feedback', visuals.appliedFeedback)}
        ${renderListCard('Visual moments', visuals.visualMoments)}
      </div>
    </div>
  `);
}

function renderPackageSection(client: ClientWorkspace) {
  const pkg = client.outputs.package;
  if (!pkg) return '';

  return renderSection('Approval package', `
    <div class="stack">
      ${renderParagraphBlock('Executive summary', pkg.executiveSummary)}
      ${renderParagraphBlock('Strategy summary', pkg.strategySummary)}
      ${renderParagraphBlock('Idea summary', pkg.ideaSummary)}
      ${renderParagraphBlock('Script summary', pkg.scriptSummary)}
      ${renderParagraphBlock('Visual summary', pkg.visualSummary)}
      ${renderParagraphBlock('Editing summary', pkg.editingSummary)}
      ${renderListCard('Research highlights', pkg.researchHighlights)}
      ${renderListCard('Approval checklist', pkg.approvalChecklist)}
    </div>
  `);
}

function renderSection(title: string, body: string) {
  return `
    <section class="section">
      <h2>${escapeHtml(title)}</h2>
      ${body}
    </section>
  `;
}

function renderMetricCard(label: string, value: string) {
  return `
    <div class="card">
      <p class="label">${escapeHtml(label)}</p>
      <p>${escapeHtml(value || 'Not provided')}</p>
    </div>
  `;
}

function renderParagraphBlock(label: string, value: string) {
  return `
    <div class="card">
      <p class="label">${escapeHtml(label)}</p>
      <p>${escapeHtml(value || 'Not provided')}</p>
    </div>
  `;
}

function renderListCard(label: string, items: string[]) {
  const safeItems = items.filter(Boolean);
  return `
    <div class="card">
      <p class="label">${escapeHtml(label)}</p>
      ${
        safeItems.length
          ? `<ul>${safeItems.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`
          : '<p>Not provided</p>'
      }
    </div>
  `;
}

function renderMiniField(label: string, value: string) {
  return `
    <div>
      <p class="label">${escapeHtml(label)}</p>
      <p>${escapeHtml(value || 'Not provided')}</p>
    </div>
  `;
}

function renderTags(values: string[]) {
  return values
    .filter(Boolean)
    .map((value) => `<span class="tag">${escapeHtml(value)}</span>`)
    .join('');
}

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function escapeAttribute(value: string) {
  return escapeHtml(value).replaceAll('`', '&#96;');
}

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
