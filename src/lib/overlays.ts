import { OverlayScene, OverlayScenePreview, OverlaySpec, VideoFormat } from '../types';

type OverlayRenderMeta = {
  title: string;
  hook: string;
  platform: string;
  format: VideoFormat;
};

type OverlayPreviewArtifacts = {
  html: string;
  scenePreviews: OverlayScenePreview[];
};

type SceneVisualFamily =
  | 'device'
  | 'message'
  | 'browser'
  | 'metric'
  | 'keyword'
  | 'timeline'
  | 'cta'
  | 'grid';

type SceneRecipe = {
  seed: number;
  family: SceneVisualFamily;
  dominantObject: string;
  composition: 'left-heavy' | 'right-heavy' | 'centered' | 'split' | 'stacked';
  textPlacement: 'top-left' | 'middle-left' | 'center' | 'bottom-left' | 'top-center';
  motionPattern: 'drift' | 'pulse' | 'sweep' | 'stack-rise' | 'ticker' | 'beacon';
  supportStyle: 'chips' | 'bars' | 'threads' | 'panels' | 'rings' | 'cards';
  supportCount: number;
  depth: 'flat' | 'layered' | 'deep';
  align: 'left' | 'center';
  accent: string;
  accentSoft: string;
  tintClass: string;
  supportingElements: string[];
  contrastStrategy: 'type-first' | 'object-first';
  cueSpecificity: 'low' | 'medium' | 'high';
};

type SceneAnalysis = {
  fullText: string;
  cueText: string;
  cueWords: string[];
  supportingElements: string[];
  cueSpecificity: 'low' | 'medium' | 'high';
  hasTime: boolean;
  hasPercent: boolean;
  hasMoney: boolean;
  hasDevice: boolean;
  hasMessage: boolean;
  hasInterface: boolean;
  hasStat: boolean;
  hasCta: boolean;
  shortPrimary: boolean;
};

type SceneRenderIntent =
  | 'text-hero'
  | 'message-stack'
  | 'workflow-surface'
  | 'proof-stat'
  | 'device-moment'
  | 'timeline-beat'
  | 'cta-endcard';

type SceneLayoutMode =
  | 'text-left-object-right'
  | 'text-right-object-left'
  | 'centered-hero'
  | 'top-text-bottom-object'
  | 'bottom-text-top-object';

type SceneTextDensity = 'low' | 'medium' | 'high';

type TextHierarchyLayout =
  | 'headline-focus'
  | 'centered-block'
  | 'sidebar-stack'
  | 'split-emphasis'
  | 'badge-accent';

type SceneLayoutPlan = {
  renderIntent: SceneRenderIntent;
  layoutMode: SceneLayoutMode;
  textDensity: SceneTextDensity;
  supportBudget: number;
  typeFirst: boolean;
  textMaxWidth: string;
  headlineSize: string;
  objectScale: number;
  objectOpacity: number;
  showSecondary: boolean;
  showAccentChip: boolean;
  objectClassName: string;
};

const SHARED_STYLES = `
:root {
  color-scheme: dark;
  --bg: #0c1118;
  --panel: rgba(17, 24, 39, 0.84);
  --panel-soft: rgba(19, 28, 41, 0.72);
  --line: rgba(255,255,255,0.12);
  --line-soft: rgba(255,255,255,0.08);
  --text: #f6efe6;
  --muted: rgba(246, 239, 230, 0.72);
  --shadow: 0 24px 80px rgba(0,0,0,0.28);
}
* { box-sizing: border-box; }
html, body { min-height: 100%; }
body {
  margin: 0;
  font-family: "Avenir Next", "Segoe UI", sans-serif;
  color: var(--text);
  background:
    radial-gradient(circle at top left, rgba(255,215,150,0.12), transparent 24%),
    radial-gradient(circle at 88% 12%, rgba(217,119,87,0.14), transparent 24%),
    linear-gradient(180deg, #0c1118 0%, #101721 48%, #0d1219 100%);
}
.gallery-shell { padding: 28px 0 44px; }
.stage-only {
  display: grid;
  place-items: center;
  min-height: 100vh;
  padding: 18px;
}
.page-shell {
  width: min(1180px, calc(100vw - 32px));
  margin: 0 auto;
}
.doc-header {
  display: grid;
  gap: 14px;
  padding-bottom: 22px;
}
.eyebrow {
  text-transform: uppercase;
  letter-spacing: 0.18em;
  font-size: 10px;
  color: #efc26e;
}
.doc-header h1 {
  margin: 0;
  font-size: clamp(28px, 4vw, 44px);
  line-height: 0.96;
  letter-spacing: -0.05em;
}
.doc-header p {
  margin: 0;
  max-width: 720px;
  color: var(--muted);
  font-size: 14px;
  line-height: 1.6;
}
.summary-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 14px;
}
.summary-card,
.scene-card,
.preview-shell {
  border: 1px solid var(--line);
  background: var(--panel);
  border-radius: 24px;
  box-shadow: var(--shadow);
}
.summary-card {
  padding: 16px 18px;
}
.summary-card label {
  display: block;
  margin-bottom: 8px;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  font-size: 10px;
  color: var(--muted);
}
.summary-card p {
  margin: 0;
  color: var(--text);
  font-size: 14px;
  line-height: 1.5;
}
.gallery-grid {
  display: grid;
  gap: 18px;
  margin-top: 20px;
}
.scene-card {
  padding: 16px;
  background:
    linear-gradient(180deg, rgba(255,255,255,0.04), rgba(255,255,255,0.01)),
    rgba(12,18,28,0.86);
}
.scene-card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
}
.scene-label {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  align-items: center;
}
.pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border-radius: 999px;
  border: 1px solid rgba(255,255,255,0.12);
  background: rgba(255,255,255,0.05);
  color: var(--muted);
  padding: 7px 10px;
  font-size: 10px;
  line-height: 1;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.pill.accent {
  color: #fff2dc;
}
.preview-shell {
  padding: 14px;
  background: rgba(8,13,22,0.84);
}
.preview-stage {
  --scene-accent: #efc26e;
  --scene-accent-soft: rgba(239,194,110,0.18);
  position: relative;
  overflow: hidden;
  border-radius: 28px;
  border: 1px solid rgba(255,255,255,0.08);
  background:
    linear-gradient(180deg, rgba(22, 31, 45, 0.97), rgba(11, 18, 27, 0.98)),
    radial-gradient(circle at top right, var(--scene-accent-soft), transparent 38%);
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.04);
}
.preview-stage.short-form {
  aspect-ratio: 16 / 9;
  width: 100%;
}
.preview-stage.long-form {
  aspect-ratio: 16 / 9;
  width: min(100%, 920px);
  min-height: 320px;
}
.preview-stage::before {
  content: "";
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at top left, rgba(131,183,216,0.14), transparent 26%),
    radial-gradient(circle at 84% 16%, rgba(217,119,87,0.12), transparent 24%);
  pointer-events: none;
}
.preview-stage::after {
  content: "";
  position: absolute;
  inset: 16px;
  border-radius: 22px;
  border: 1px solid rgba(255,255,255,0.06);
  pointer-events: none;
}
.scene-surface {
  position: absolute;
  inset: 18px;
  overflow: hidden;
  border-radius: 22px;
  border: 1px solid rgba(255,255,255,0.08);
  background:
    linear-gradient(135deg, rgba(255,255,255,0.05), rgba(255,255,255,0.01)),
    linear-gradient(180deg, rgba(255,255,255,0.02), rgba(255,255,255,0));
}
.scene-surface::before {
  content: "";
  position: absolute;
  inset: -18%;
  background:
    radial-gradient(circle at 24% 18%, var(--scene-accent-soft), transparent 22%),
    radial-gradient(circle at 80% 18%, rgba(131,183,216,0.12), transparent 24%),
    radial-gradient(circle at 52% 78%, rgba(217,119,87,0.1), transparent 22%);
  animation: sceneAmbient 10s ease-in-out infinite;
  pointer-events: none;
}
.scene-surface::after {
  content: "";
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px);
  background-size: 34px 34px;
  opacity: 0.08;
  pointer-events: none;
}
.scene-layout {
  position: relative;
  z-index: 1;
  display: grid;
  height: 100%;
  gap: clamp(18px, 3vw, 42px);
  padding: clamp(18px, 3vw, 28px);
  align-items: stretch;
}
.scene-layout.mode-text-left-object-right {
  grid-template-columns: minmax(0, 1.05fr) minmax(240px, 0.95fr);
  grid-template-areas: "text object";
}
.scene-layout.mode-text-right-object-left {
  grid-template-columns: minmax(240px, 0.95fr) minmax(0, 1.05fr);
  grid-template-areas: "object text";
}
.scene-layout.mode-centered-hero {
  grid-template-areas: "stack";
}
.scene-layout.mode-top-text-bottom-object,
.scene-layout.mode-bottom-text-top-object {
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto minmax(0, 1fr);
}
.scene-layout.mode-top-text-bottom-object {
  grid-template-areas:
    "text"
    "object";
}
.scene-layout.mode-bottom-text-top-object {
  grid-template-areas:
    "object"
    "text";
}
.scene-copy {
  grid-area: text;
  display: grid;
  align-content: center;
  min-width: 0;
  position: relative;
  z-index: 2;
}
.scene-copy.align-top { align-content: start; }
.scene-copy.align-bottom { align-content: end; }
.scene-copy.align-center {
  justify-items: center;
  text-align: center;
}
.scene-object-zone {
  grid-area: object;
  position: relative;
  min-width: 0;
  min-height: 0;
  border-radius: 24px;
  overflow: hidden;
  border: 1px solid rgba(255,255,255,0.07);
  background:
    linear-gradient(180deg, rgba(255,255,255,0.03), rgba(255,255,255,0.01)),
    rgba(10, 17, 26, 0.36);
}
.scene-layout.mode-centered-hero .scene-object-zone {
  grid-area: stack;
  align-self: stretch;
  justify-self: stretch;
  opacity: var(--object-opacity, 0.3);
}
.scene-layout.mode-centered-hero .scene-copy {
  grid-area: stack;
  align-content: center;
  justify-items: center;
  text-align: center;
  max-width: min(74%, 680px);
  margin: 0 auto;
}
.scene-layout.type-first .scene-object-zone {
  opacity: var(--object-opacity, 0.34);
}
.scene-layout.object-first .scene-object-zone {
  opacity: var(--object-opacity, 1);
}
.scene-object-zone.background-object {
  border-color: rgba(255,255,255,0.04);
  background: rgba(10, 17, 26, 0.18);
}
.scene-object-zone.foreground-object {
  background:
    linear-gradient(180deg, rgba(255,255,255,0.035), rgba(255,255,255,0.01)),
    rgba(10, 17, 26, 0.42);
}
.scene-layout.density-high .scene-object-zone {
  min-height: 180px;
}
.scene-layout.density-low .scene-object-zone {
  min-height: 210px;
}
.object-shell {
  position: relative;
  height: 100%;
  width: 100%;
  padding: 18px;
  transform: scale(var(--object-scale, 1));
  transform-origin: center;
}
.object-shell.centered {
  display: grid;
  place-items: center;
}
.object-shell.column {
  display: grid;
  align-content: center;
  gap: 12px;
}
.object-shell.panel {
  display: grid;
  gap: 12px;
  align-content: stretch;
}
.object-backdrop-word {
  position: absolute;
  inset: auto 4% 8% auto;
  font-size: clamp(50px, 9vw, 110px);
  line-height: 0.84;
  font-weight: 800;
  letter-spacing: -0.08em;
  color: rgba(255,245,223,0.14);
  text-transform: uppercase;
  text-align: right;
  max-width: 44%;
  overflow-wrap: anywhere;
}
.object-beam {
  position: absolute;
  inset: -14% auto -8% 16%;
  width: 22%;
  background: linear-gradient(180deg, var(--scene-accent-soft), transparent 72%);
  transform: skewX(-18deg);
  filter: blur(2px);
}
.copy-stack {
  display: grid;
  gap: 12px;
  max-width: min(var(--text-max, 32ch), 100%);
}
.copy-stack.hierarchy-sidebar {
  grid-template-columns: minmax(0, 1fr) minmax(220px, 0.9fr);
  gap: clamp(12px, 2vw, 22px);
  align-items: start;
}
.copy-stack.hierarchy-sidebar .sidebar-main {
  display: grid;
  gap: 12px;
}
.copy-stack.hierarchy-sidebar .sidebar-support {
  display: grid;
  gap: 12px;
  align-content: center;
}
.copy-stack.hierarchy-split {
  gap: 14px;
}
.split-support {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 12px;
  align-items: start;
}
.split-support .secondary-copy {
  margin: 0;
}
.copy-stack.hierarchy-badge {
  gap: 10px;
}
.copy-stack.hierarchy-centered {
  justify-items: center;
  text-align: center;
}
.copy-stack.compact {
  gap: 10px;
}
.copy-stack .primary-copy {
  max-width: min(var(--headline-max, 11ch), 100%);
}
.scene-copy .primary-copy,
.scene-copy .secondary-copy,
.scene-copy .metric-hero {
  max-width: 100%;
}
.scene-copy .secondary-copy {
  max-width: min(32ch, 100%);
}
.archetype-shell {
  position: relative;
  z-index: 1;
  display: grid;
  height: 100%;
  gap: clamp(18px, 3vw, 32px);
  padding: clamp(22px, 3vw, 30px);
}
.copy-rail {
  min-width: 0;
  display: grid;
  align-content: center;
}
.copy-rail.centered {
  justify-items: center;
  text-align: center;
}
.object-rail {
  min-width: 0;
  min-height: 220px;
  border-radius: 24px;
  border: 1px solid rgba(255,255,255,0.06);
  background:
    linear-gradient(180deg, rgba(255,255,255,0.03), rgba(255,255,255,0.01)),
    rgba(10, 17, 26, 0.28);
  overflow: hidden;
}
.archetype-hero {
  grid-template-areas: "stack";
}
.archetype-hero .copy-rail,
.archetype-hero .backdrop-rail {
  grid-area: stack;
}
.archetype-hero .copy-rail {
  max-width: min(58%, 520px);
  align-self: center;
}
.archetype-hero.centered .copy-rail {
  max-width: min(72%, 680px);
}
.backdrop-rail {
  position: relative;
  display: grid;
  place-items: center end;
  opacity: 0.42;
}
.archetype-hero.centered .backdrop-rail {
  place-items: center;
  opacity: 0.28;
}
.archetype-split {
  grid-template-columns: minmax(0, 1.05fr) minmax(260px, 0.95fr);
  align-items: center;
}
.archetype-split.reverse .copy-rail {
  order: 2;
}
.archetype-split.reverse .object-rail {
  order: 1;
}
.archetype-stat {
  grid-template-columns: minmax(0, 1fr) minmax(240px, 0.9fr);
  align-items: center;
}
.archetype-end {
  grid-template-areas: "stack";
  place-items: center;
  text-align: center;
}
.archetype-end .copy-rail,
.archetype-end .backdrop-rail {
  grid-area: stack;
}
.archetype-end .copy-rail {
  max-width: min(76%, 720px);
  justify-items: center;
}
.archetype-end .backdrop-rail {
  place-items: center;
  opacity: 0.3;
}
.mini-kicker {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border-radius: 999px;
  border: 1px solid rgba(255,255,255,0.1);
  background: rgba(255,255,255,0.05);
  color: rgba(246,239,230,0.76);
  padding: 7px 10px;
  font-size: 10px;
  line-height: 1;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
.hero-accent-word {
  font-size: clamp(64px, 10vw, 148px);
  line-height: 0.82;
  font-weight: 800;
  letter-spacing: -0.08em;
  color: rgba(255,245,223,0.14);
  text-transform: uppercase;
  text-align: right;
  max-width: 52%;
  overflow-wrap: anywhere;
}
.template-scene {
  position: relative;
  z-index: 1;
  display: grid;
  height: 100%;
  gap: clamp(18px, 3vw, 30px);
  padding: clamp(24px, 3vw, 34px);
}
.template-copy {
  min-width: 0;
  display: grid;
  align-content: center;
}
.template-copy.centered {
  justify-items: center;
  text-align: center;
}
.template-copy .copy-stack {
  gap: 10px;
}
.template-phone,
.template-message,
.template-proof {
  grid-template-columns: minmax(0, 1fr) minmax(280px, 0.92fr);
  align-items: center;
}
.template-phone.reverse .template-copy,
.template-message.reverse .template-copy,
.template-proof.reverse .template-copy {
  order: 2;
}
.template-phone.reverse .template-visual,
.template-message.reverse .template-visual,
.template-proof.reverse .template-visual {
  order: 1;
}
.template-browser {
  grid-template-rows: auto minmax(0, 1fr);
}
.template-keyword,
.template-cta {
  grid-template-areas: "stack";
  place-items: center;
}
.template-keyword .template-copy,
.template-keyword .template-visual,
.template-cta .template-copy,
.template-cta .template-visual {
  grid-area: stack;
}
.template-keyword .template-copy,
.template-cta .template-copy {
  max-width: min(72%, 720px);
}
.template-keyword:not(.centered) {
  grid-template-areas: unset;
  grid-template-columns: minmax(0, 1fr) minmax(260px, 0.9fr);
  place-items: unset;
  align-items: center;
}
.template-keyword:not(.centered) .template-copy,
.template-keyword:not(.centered) .template-visual {
  grid-area: unset;
}
.template-visual {
  min-width: 0;
  min-height: 220px;
  position: relative;
}
.template-browser .template-visual {
  min-height: 260px;
}
.phone-lockscreen {
  position: relative;
  width: min(72%, 270px);
  aspect-ratio: 9 / 18;
  margin: 0 auto;
  border-radius: 30px;
  border: 1px solid rgba(255,255,255,0.12);
  background:
    radial-gradient(circle at 50% 18%, var(--scene-accent-soft), transparent 18%),
    linear-gradient(180deg, rgba(32,42,58,0.98), rgba(10,17,27,0.98));
  box-shadow: 0 28px 80px rgba(0,0,0,0.28);
  overflow: hidden;
}
.phone-lockscreen::before {
  content: "";
  position: absolute;
  inset: 12px;
  border-radius: 24px;
  border: 1px solid rgba(255,255,255,0.06);
  background:
    radial-gradient(circle at 50% 18%, rgba(255,255,255,0.1), transparent 16%),
    linear-gradient(180deg, rgba(255,255,255,0.03), rgba(255,255,255,0));
}
.phone-time {
  position: absolute;
  top: 18%;
  left: 50%;
  transform: translateX(-50%);
  font-size: clamp(26px, 4vw, 40px);
  font-weight: 700;
  letter-spacing: -0.05em;
  color: #fff4de;
}
.phone-alert {
  position: absolute;
  left: 14px;
  right: 14px;
  bottom: 16%;
  padding: 14px 16px;
  border-radius: 18px;
  border: 1px solid rgba(255,255,255,0.08);
  background: rgba(9,16,25,0.72);
  box-shadow: 0 18px 40px rgba(0,0,0,0.24);
}
.phone-alert strong,
.proof-note strong {
  display: block;
  margin-bottom: 6px;
  font-size: 11px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #fff2dc;
}
.phone-alert span,
.proof-note span {
  display: block;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.4;
}
.phone-glow-wrap {
  position: absolute;
  inset: 10% 0 0 0;
  display: grid;
  place-items: center;
}
.message-column {
  display: grid;
  gap: 12px;
  align-content: center;
  height: 100%;
}
.grid-content-stack {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  align-content: center;
  height: 100%;
}
.message-bubble {
  padding: 14px 16px;
  border-radius: 18px;
  border: 1px solid rgba(255,255,255,0.14);
  background: rgba(10,17,26,0.72);
  box-shadow: 0 16px 36px rgba(0,0,0,0.2);
}
.message-bubble.alt {
  margin-left: 28px;
  background: rgba(239,194,110,0.12);
}
.message-bubble strong {
  display: block;
  margin-bottom: 6px;
  font-size: 10px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #fff2dc;
}
.message-bubble span {
  display: block;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.4;
}
.grid-panel {
  padding: 14px;
  border-radius: 16px;
  border: 1px solid rgba(255,255,255,0.12);
  background: rgba(10,17,26,0.66);
  display: grid;
  gap: 8px;
}
.grid-panel.alt {
  background: rgba(239,194,110,0.12);
}
.grid-panel strong {
  font-size: 10px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #fff2dc;
}
.grid-panel span {
  color: var(--muted);
  font-size: 12px;
  line-height: 1.35;
}
.bubble-bar {
  display: block;
  height: 11px;
  border-radius: 999px;
  background: rgba(255,255,255,0.22);
  margin-bottom: 8px;
  width: 85%;
}
.bubble-bar.long { width: 85%; }
.bubble-bar.medium { width: 64%; }
.bubble-bar.short { width: 42%; }
.phone-alert-icon {
  display: block;
  width: 20px;
  height: 20px;
  border-radius: 8px;
  background: rgba(255,255,255,0.14);
  margin-bottom: 10px;
}
.phone-alert-bars {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.phone-alert-bars i {
  display: block;
  height: 9px;
  border-radius: 999px;
  background: rgba(255,255,255,0.1);
  width: 80%;
}
.phone-alert-bars i:last-child { width: 55%; }
.proof-board {
  position: relative;
  height: 100%;
  min-height: 240px;
  border-radius: 26px;
  border: 1px solid rgba(255,255,255,0.08);
  background:
    linear-gradient(180deg, rgba(255,255,255,0.03), rgba(255,255,255,0.01)),
    rgba(12,18,28,0.42);
}
.proof-ring {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: min(62%, 260px);
  aspect-ratio: 1;
  border-radius: 999px;
  border: 1px solid rgba(255,255,255,0.12);
  background: radial-gradient(circle, var(--scene-accent-soft), transparent 62%);
}
.proof-note {
  position: absolute;
  left: 10%;
  right: 10%;
  bottom: 12%;
  padding: 14px 16px;
  border-radius: 18px;
  border: 1px solid rgba(255,255,255,0.08);
  background: rgba(9,16,25,0.72);
}
.proof-rich .proof-note .stat-value {
  margin-top: 10px;
}
.timeline-points {
  position: absolute;
  left: 10%;
  right: 10%;
  bottom: 12%;
  display: grid;
  gap: 8px;
}
.timeline-point {
  display: inline-flex;
  width: fit-content;
  align-items: center;
  border-radius: 999px;
  border: 1px solid rgba(255,255,255,0.1);
  background: rgba(9,16,25,0.68);
  color: var(--muted);
  padding: 6px 10px;
  font-size: 10px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.timeline-point.active {
  border-color: var(--scene-accent);
  color: var(--scene-accent);
}
.browser-frame-wide {
  position: relative;
  min-height: 260px;
  border-radius: 28px;
  border: 1px solid rgba(255,255,255,0.09);
  overflow: hidden;
  background:
    linear-gradient(180deg, rgba(22,31,45,0.97), rgba(11,18,27,0.98));
  box-shadow: 0 22px 56px rgba(0,0,0,0.24);
}
.browser-wide-top {
  height: 44px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 16px;
  border-bottom: 1px solid rgba(255,255,255,0.08);
  background: rgba(255,255,255,0.04);
}
.browser-wide-top i {
  display: block;
  width: 10px;
  height: 10px;
  border-radius: 999px;
  background: rgba(255,255,255,0.18);
}
.browser-wide-body {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(220px, 0.85fr);
  gap: 20px;
  min-height: 216px;
  padding: 18px;
}
.browser-content-stack {
  display: grid;
  gap: 10px;
  align-content: start;
}
.browser-row {
  display: grid;
  gap: 6px;
}
.browser-row span {
  color: var(--muted);
  font-size: 11px;
  line-height: 1.35;
}
.browser-side-note {
  align-self: start;
  padding: 14px 16px;
  border-radius: 18px;
  border: 1px solid rgba(255,255,255,0.08);
  background: rgba(9,16,25,0.62);
}
.browser-side-note strong {
  display: block;
  margin-bottom: 6px;
  font-size: 10px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #fff2dc;
}
.browser-side-note span {
  color: var(--muted);
  font-size: 12px;
  line-height: 1.4;
}
.keyword-backdrop {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  opacity: 0.24;
  pointer-events: none;
}
.keyword-backdrop-word {
  font-size: clamp(52px, 8vw, 120px);
  line-height: 0.9;
  font-weight: 800;
  letter-spacing: -0.09em;
  color: #fff0d9;
  text-transform: uppercase;
  max-width: 80%;
  text-align: center;
  overflow-wrap: anywhere;
}
.template-keyword .keyword-backdrop-word.long-copy,
.template-keyword .keyword-backdrop-word.dense-copy {
  display: none;
}
.keyword-beam-wide {
  position: absolute;
  inset: -12% auto -10% 36%;
  width: 18%;
  background: linear-gradient(180deg, var(--scene-accent-soft), transparent 72%);
  transform: skewX(-18deg);
  filter: blur(2px);
}
.cta-backdrop {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  opacity: 0.34;
}
.cta-badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 14px 20px;
  border-radius: 999px;
  border: 1px solid var(--scene-accent);
  background: rgba(255,255,255,0.05);
  color: var(--scene-accent);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.tint-device .scene-surface,
.tint-cta .scene-surface {
  background:
    linear-gradient(160deg, rgba(217,119,87,0.18), rgba(16,23,34,0.24)),
    linear-gradient(180deg, rgba(255,255,255,0.04), rgba(255,255,255,0.01));
}
.tint-metric .scene-surface,
.tint-browser .scene-surface {
  background:
    linear-gradient(160deg, rgba(131,183,216,0.14), rgba(16,23,34,0.18)),
    linear-gradient(180deg, rgba(255,255,255,0.04), rgba(255,255,255,0.01));
}
.tint-keyword .scene-surface,
.tint-grid .scene-surface,
.tint-timeline .scene-surface {
  background:
    linear-gradient(160deg, rgba(239,194,110,0.16), rgba(16,23,34,0.18)),
    linear-gradient(180deg, rgba(255,255,255,0.04), rgba(255,255,255,0.01));
}
.scene-content {
  position: relative;
  z-index: 1;
  height: 100%;
  display: grid;
  padding: 18px;
}
.scene-content.place-top-left { align-content: start; justify-items: start; }
.scene-content.place-middle-left { align-content: center; justify-items: start; }
.scene-content.place-center { align-content: center; justify-items: center; text-align: center; }
.scene-content.place-bottom-left { align-content: end; justify-items: start; }
.scene-content.place-top-center { align-content: start; justify-items: center; text-align: center; }
.text-stack {
  position: relative;
  display: grid;
  gap: 14px;
  max-width: min(60%, 480px);
}
.align-center .text-stack { justify-items: center; }
.kicker-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.eyebrow-pill,
.timing-pill,
.micro-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border-radius: 999px;
  border: 1px solid rgba(255,255,255,0.12);
  background: rgba(255,255,255,0.06);
  padding: 8px 12px;
  font-size: 10px;
  line-height: 1;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
.eyebrow-pill { color: #fff2dc; }
.timing-pill { color: var(--scene-accent); }
.micro-pill { color: rgba(246,239,230,0.78); }
.primary-copy {
  margin: 0;
  font-size: clamp(30px, 5vw, 62px);
  line-height: 0.92;
  letter-spacing: -0.055em;
  font-weight: 700;
  max-width: 12ch;
}
.align-center .primary-copy {
  max-width: 11ch;
}
.secondary-copy {
  margin: 0;
  color: var(--muted);
  font-size: clamp(14px, 2vw, 18px);
  line-height: 1.5;
  max-width: 34ch;
}
.emphasis-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  align-self: start;
  min-width: 112px;
  padding: 14px 18px;
  border-radius: 20px;
  border: 1px solid rgba(255,255,255,0.12);
  background: linear-gradient(135deg, var(--scene-accent-soft), rgba(255,255,255,0.04));
  color: #fff5e8;
  font-size: clamp(18px, 3vw, 28px);
  line-height: 1;
  font-weight: 700;
  letter-spacing: -0.04em;
}
.caption-strip {
  display: grid;
  gap: 10px;
  max-width: 38ch;
}
.caption-line {
  height: 12px;
  border-radius: 999px;
  background: linear-gradient(90deg, rgba(255,255,255,0.12), rgba(255,255,255,0.04));
}
.caption-line.short { width: 62%; }
.caption-line.medium { width: 78%; }
.scene-motif {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
}
.scene-motif > * { position: absolute; }
.layer-card,
.layer-panel,
.layer-browser,
.layer-device,
.layer-thread,
.layer-stat,
.layer-callout,
.layer-beacon,
.layer-ripple {
  border: 1px solid rgba(255,255,255,0.11);
  background: rgba(9,16,25,0.58);
  box-shadow: 0 22px 60px rgba(0,0,0,0.24);
}
.layer-device {
  width: var(--object-width, 220px);
  aspect-ratio: 9 / 19;
  border-radius: 28px;
  overflow: hidden;
  animation: floatSoft 6.4s ease-in-out infinite;
}
.layer-device::before {
  content: "";
  position: absolute;
  inset: 10px;
  border-radius: 22px;
  background:
    radial-gradient(circle at 50% 16%, var(--scene-accent-soft), transparent 18%),
    linear-gradient(180deg, rgba(131,183,216,0.16), rgba(11,18,27,0.12));
  border: 1px solid rgba(255,255,255,0.08);
}
.device-time {
  top: 15%;
  left: 50%;
  transform: translateX(-50%);
  font-size: clamp(22px, 3vw, 34px);
  font-weight: 700;
  letter-spacing: -0.04em;
  color: #fff4de;
}
.device-toast {
  left: 14px;
  right: 14px;
  bottom: 16%;
  padding: 12px 14px;
  border-radius: 18px;
  background: rgba(10,15,23,0.72);
  border: 1px solid rgba(255,255,255,0.08);
  color: var(--muted);
  font-size: 12px;
  line-height: 1.35;
}
.layer-glow {
  width: var(--glow-size, 260px);
  aspect-ratio: 1;
  border-radius: 999px;
  background: radial-gradient(circle, rgba(255,255,255,0.06), var(--scene-accent-soft) 44%, transparent 72%);
  filter: blur(10px);
  animation: pulseGlow 3.2s ease-in-out infinite;
}
.thread-stack {
  width: min(58%, 420px);
  display: grid;
  gap: 10px;
}
.layer-thread {
  padding: 12px 14px;
  border-radius: 18px;
  animation: riseCard 5.2s ease-in-out infinite;
}
.layer-thread.alt {
  margin-left: 24px;
  background: rgba(239,194,110,0.12);
}
.thread-title,
.panel-title,
.browser-title,
.stat-title,
.beacon-title,
.ripple-title {
  display: block;
  margin-bottom: 8px;
  color: #fff2dc;
  font-size: 11px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
.thread-copy,
.panel-copy,
.browser-copy,
.stat-copy,
.beacon-copy,
.ripple-copy {
  color: var(--muted);
  font-size: 12px;
  line-height: 1.35;
}
.layer-browser {
  width: min(68%, 460px);
  min-height: 264px;
  border-radius: 24px;
  overflow: hidden;
}
.browser-top {
  height: 40px;
  border-bottom: 1px solid rgba(255,255,255,0.08);
  background: rgba(255,255,255,0.05);
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 14px;
}
.browser-top i {
  display: block;
  width: 10px;
  height: 10px;
  border-radius: 999px;
  background: rgba(255,255,255,0.2);
}
.browser-body {
  position: relative;
  min-height: 208px;
  padding: 16px;
  display: grid;
  gap: 10px;
}
.browser-bar {
  height: 12px;
  border-radius: 999px;
  background: rgba(255,255,255,0.08);
}
.browser-bar.short { width: 54%; }
.browser-bar.medium { width: 72%; }
.browser-bar.long { width: 88%; }
.browser-sweep {
  inset: 48px -20% 18px -20%;
  background: linear-gradient(90deg, transparent, var(--scene-accent-soft), transparent);
  transform: skewX(-16deg);
  animation: sweepBar 3.8s linear infinite;
}
.browser-callouts {
  position: absolute;
  inset: auto 12px 12px auto;
  display: grid;
  gap: 8px;
}
.layer-callout {
  padding: 10px 12px;
  border-radius: 16px;
  background: rgba(19, 30, 44, 0.72);
}
.layer-callout:nth-child(2) { margin-left: 24px; }
.layer-callout:nth-child(3) { margin-left: 10px; }
.layer-stat {
  width: min(42%, 280px);
  padding: 16px;
  border-radius: 22px;
}
.stat-value {
  display: block;
  margin-top: 10px;
  color: #fff5df;
  font-size: clamp(28px, 4vw, 42px);
  line-height: 0.95;
  letter-spacing: -0.05em;
  font-weight: 700;
}
.stat-bars {
  display: grid;
  gap: 9px;
  margin-top: 12px;
}
.stat-bars i {
  display: block;
  height: 10px;
  border-radius: 999px;
  background: linear-gradient(90deg, rgba(131,183,216,0.22), var(--scene-accent-soft));
}
.stat-bars i:nth-child(2) { width: 72%; }
.stat-bars i:nth-child(3) { width: 56%; }
.layer-ring {
  width: min(34%, 240px);
  aspect-ratio: 1;
  border-radius: 999px;
  border: 1px solid rgba(255,255,255,0.08);
  background: radial-gradient(circle, var(--scene-accent-soft), transparent 60%);
}
.layer-ring::before,
.layer-ring::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  border: 1px solid rgba(255,255,255,0.14);
  animation: ringPulse 3s ease-out infinite;
}
.layer-ring::after { animation-delay: 0.8s; }
.beam {
  width: 34%;
  background: linear-gradient(180deg, var(--scene-accent-soft), transparent 70%);
  transform: skewX(-18deg);
  filter: blur(2px);
}
.keyword-ghost {
  font-size: clamp(48px, 9vw, 104px);
  line-height: 0.88;
  font-weight: 800;
  letter-spacing: -0.08em;
  color: rgba(255,245,223,0.22);
  text-transform: uppercase;
  max-width: 36%;
  overflow-wrap: anywhere;
}
.grid-stack {
  width: min(64%, 460px);
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.layer-panel {
  min-height: 108px;
  padding: 14px;
  border-radius: 18px;
  animation: riseCard 5.6s ease-in-out infinite;
}
.layer-panel:nth-child(2) { animation-delay: 0.2s; }
.layer-panel:nth-child(3) { animation-delay: 0.45s; }
.layer-panel:nth-child(4) { animation-delay: 0.7s; }
.layer-beacon {
  width: min(28%, 180px);
  padding: 16px;
  border-radius: 22px;
  text-align: center;
}
.beacon-rings {
  width: min(36%, 240px);
  aspect-ratio: 1;
  border-radius: 999px;
  border: 1px solid rgba(255,255,255,0.08);
  background: radial-gradient(circle, rgba(131,183,216,0.12), transparent 58%);
}
.beacon-rings::before,
.beacon-rings::after {
  content: "";
  position: absolute;
  inset: 10%;
  border-radius: inherit;
  border: 1px solid rgba(255,255,255,0.18);
  animation: ringPulse 3.2s ease-out infinite;
}
.beacon-rings::after { animation-delay: 0.95s; }
.layer-ripple {
  width: min(64%, 460px);
  padding: 18px;
  border-radius: 22px;
}
.ripple-line {
  position: relative;
  height: 4px;
  margin-top: 18px;
  border-radius: 999px;
  background: rgba(255,255,255,0.08);
}
.ripple-line i {
  position: absolute;
  top: -6px;
  width: 16px;
  height: 16px;
  border-radius: 999px;
  background: linear-gradient(135deg, var(--scene-accent), #d47b57);
  animation: blinkDot 2.4s ease-in-out infinite;
}
.ripple-line i:nth-child(1) { left: 14%; }
.ripple-line i:nth-child(2) { left: 46%; animation-delay: 0.35s; }
.ripple-line i:nth-child(3) { left: 78%; animation-delay: 0.7s; }
.layer-signal {
  width: min(44%, 280px);
  padding: 20px 24px;
  border-radius: 20px;
  border: 1px solid rgba(255,255,255,0.11);
  background: rgba(9,16,25,0.65);
  box-shadow: 0 22px 60px rgba(0,0,0,0.28);
  display: grid;
  gap: 10px;
  animation: floatSoft 6s ease-in-out infinite;
}
.signal-label {
  display: block;
  color: var(--scene-accent);
  font-size: clamp(20px, 3.2vw, 32px);
  font-weight: 700;
  letter-spacing: -0.04em;
  line-height: 0.95;
}
.signal-body {
  display: block;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.4;
  letter-spacing: 0.02em;
}
.signal-dot {
  display: block;
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: var(--scene-accent);
  animation: blinkDot 2.8s ease-in-out infinite;
}
.metric-hero {
  color: var(--scene-accent);
  font-size: clamp(52px, 9vw, 96px);
  font-weight: 800;
  line-height: 0.88;
  letter-spacing: -0.06em;
}
.cta-action {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 12px 20px;
  border-radius: 999px;
  border: 1px solid var(--scene-accent);
  background: rgba(255,255,255,0.04);
  color: var(--scene-accent);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.shape-pillars {
  display: grid;
  gap: 10px;
}
.shape-pillars i {
  display: block;
  height: 12px;
  border-radius: 999px;
  background: linear-gradient(90deg, rgba(255,255,255,0.15), rgba(255,255,255,0.04));
}
.shape-pillars i:nth-child(2) { width: 84%; }
.shape-pillars i:nth-child(3) { width: 62%; }
.anim {
  opacity: 0;
  animation-duration: 920ms;
  animation-fill-mode: both;
  animation-iteration-count: 1;
  animation-timing-function: cubic-bezier(.2,.8,.2,1);
  animation-name: var(--entry-animation);
}
.delay-2 { animation-delay: 180ms; }
.delay-3 { animation-delay: 340ms; }
.delay-4 { animation-delay: 520ms; }
@keyframes scaleBlurIn {
  0%, 18% { opacity: 0; transform: scale(0.9); filter: blur(18px); }
  30%, 84% { opacity: 1; transform: scale(1); filter: blur(0); }
  100% { opacity: 0.96; transform: scale(1); filter: blur(0); }
}
@keyframes slideUp {
  0%, 16% { opacity: 0; transform: translateY(26px); }
  30%, 84% { opacity: 1; transform: translateY(0); }
  100% { opacity: 0.96; transform: translateY(0); }
}
@keyframes staggerReveal {
  0%, 16% { opacity: 0; transform: translateY(18px); letter-spacing: 0.12em; }
  32%, 84% { opacity: 1; transform: translateY(0); letter-spacing: 0.02em; }
  100% { opacity: 0.96; transform: translateY(0); letter-spacing: 0.02em; }
}
@keyframes wordSwap {
  0%, 14% { opacity: 0; transform: translateY(10px) scale(0.95); }
  32%, 84% { opacity: 1; transform: translateY(0) scale(1.03); }
  100% { opacity: 0.97; transform: translateY(0) scale(1); }
}
@keyframes highlightFlash {
  0%, 16% { opacity: 0; box-shadow: 0 0 0 rgba(255,255,255,0); }
  34%, 70% { opacity: 1; box-shadow: 0 0 36px var(--scene-accent-soft); }
  100% { opacity: 0.96; box-shadow: 0 0 0 rgba(255,255,255,0); }
}
@keyframes punchIn {
  0%, 14% { opacity: 0; transform: scale(0.8); }
  32%, 84% { opacity: 1; transform: scale(1.04); }
  100% { opacity: 0.97; transform: scale(1); }
}
@keyframes sceneAmbient {
  0%, 100% { transform: translate3d(0, 0, 0); }
  50% { transform: translate3d(0, -8px, 0); }
}
@keyframes floatSoft {
  0%, 100% { transform: translate3d(0, 0, 0); }
  50% { transform: translate3d(0, -10px, 0); }
}
@keyframes pulseGlow {
  0%, 100% { opacity: 0.45; transform: scale(0.96); }
  50% { opacity: 1; transform: scale(1.04); }
}
@keyframes sweepBar {
  0% { transform: translateX(-120%) skewX(-16deg); opacity: 0; }
  20% { opacity: 1; }
  100% { transform: translateX(120%) skewX(-16deg); opacity: 0; }
}
@keyframes ringPulse {
  0% { transform: scale(0.88); opacity: 0.12; }
  55% { transform: scale(1.08); opacity: 0.28; }
  100% { transform: scale(1.16); opacity: 0; }
}
@keyframes riseCard {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-12px); }
}
@keyframes blinkDot {
  0%, 100% { opacity: 0.4; transform: scale(1); }
  50% { opacity: 1; transform: scale(1.28); }
}
@media (max-width: 980px) {
  .preview-stage.long-form { width: 100%; }
  .archetype-split,
  .archetype-stat {
    grid-template-columns: minmax(0, 1fr);
  }
  .archetype-hero .copy-rail,
  .archetype-end .copy-rail {
    max-width: min(82%, 100%);
  }
  .scene-layout.mode-text-left-object-right,
  .scene-layout.mode-text-right-object-left {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas:
      "text"
      "object";
  }
  .template-phone,
  .template-message,
  .template-proof {
    grid-template-columns: minmax(0, 1fr);
  }
  .copy-stack.hierarchy-sidebar {
    grid-template-columns: minmax(0, 1fr);
  }
  .split-support {
    grid-template-columns: minmax(0, 1fr);
  }
  .grid-content-stack {
    grid-template-columns: minmax(0, 1fr);
  }
  .template-keyword .template-copy,
  .template-cta .template-copy {
    max-width: min(84%, 100%);
  }
  .browser-wide-body {
    grid-template-columns: minmax(0, 1fr);
  }
}
`;

export function buildOverlayPreviewArtifacts(
  spec: OverlaySpec,
  meta: OverlayRenderMeta,
): OverlayPreviewArtifacts {
  const scenePreviews = spec.scenes.map((scene, index) => ({
    sceneId: buildSceneId(scene, index),
    label: `Scene ${index + 1} - ${summarizeOverlayScene(scene)}`,
    html: renderOverlaySceneHtml(scene, meta, index),
  }));

  return {
    html: renderOverlayGalleryHtml(spec, meta),
    scenePreviews,
  };
}

export function renderOverlayHtml(spec: OverlaySpec, meta: OverlayRenderMeta) {
  return buildOverlayPreviewArtifacts(spec, meta).html;
}

export function describeOverlayScene(scene?: OverlayScene) {
  if (!scene) {
    return 'Motion scene';
  }

  return `${humanize(scene.sceneType)} / ${humanize(scene.visualType)}`;
}

export function summarizeOverlayScene(scene: OverlayScene) {
  return `${scene.timing} · ${humanize(scene.sceneType)} · ${scene.primaryText}`;
}

function renderOverlayGalleryHtml(spec: OverlaySpec, meta: OverlayRenderMeta) {
  const sceneCards = spec.scenes
    .map((scene, index) => renderGallerySceneCard(scene, meta, index))
    .join('\n');

  return renderDocument({
    title: `${meta.title} Overlay Scene Gallery`,
    bodyClass: 'gallery-shell',
    content: `
      <main class="page-shell">
        <section class="doc-header">
          <div class="eyebrow">Spot Overlay Scene Gallery</div>
          <h1>${escapeHtml(meta.title)}</h1>
          <p>${escapeHtml(meta.hook)}</p>
        </section>
        <section class="summary-grid">
          <div class="summary-card">
            <label>Style</label>
            <p>${escapeHtml(spec.style)}</p>
          </div>
          <div class="summary-card">
            <label>Energy</label>
            <p>${escapeHtml(spec.energy)}</p>
          </div>
          <div class="summary-card">
            <label>Platform</label>
            <p>${escapeHtml(meta.platform)} · ${escapeHtml(meta.format)}</p>
          </div>
          <div class="summary-card">
            <label>Scenes</label>
            <p>${spec.scenes.length} independent motion compositions</p>
          </div>
        </section>
        <section class="gallery-grid">
          ${sceneCards}
        </section>
      </main>
    `,
  });
}

function renderOverlaySceneHtml(
  scene: OverlayScene,
  meta: OverlayRenderMeta,
  index: number,
) {
  return renderDocument({
    title: `${meta.title} - Scene ${index + 1}`,
    bodyClass: 'stage-only',
    content: renderSceneCanvas(scene, meta),
  });
}

function renderGallerySceneCard(
  scene: OverlayScene,
  meta: OverlayRenderMeta,
  index: number,
) {
  return `
    <article class="scene-card">
      <div class="scene-card-top">
        <div class="scene-label">
          <span class="pill accent">Scene ${index + 1}</span>
          <span class="pill">${escapeHtml(scene.timing)}</span>
          <span class="pill">${escapeHtml(humanize(scene.sceneType))}</span>
          <span class="pill">${escapeHtml(humanize(scene.visualType))}</span>
        </div>
        <span class="pill">${escapeHtml(scene.accentLabel)}</span>
      </div>
      <div class="preview-shell">
        ${renderSceneCanvas(scene, meta)}
      </div>
    </article>
  `;
}

function renderSceneCanvas(scene: OverlayScene, meta: OverlayRenderMeta) {
  const recipe = buildSceneRecipe(scene);
  const analysis = analyzeScene(scene);
  const archetype = chooseSceneArchetype(scene, recipe, analysis);
  const stageClass = meta.format === 'Long-form' ? 'long-form' : 'short-form';
  const animationName = toAnimationName(scene.animationIn);

  return `
    <div
      class="preview-stage ${stageClass} ${recipe.tintClass}"
      style="--entry-animation:${animationName}; --scene-accent:${recipe.accent}; --scene-accent-soft:${recipe.accentSoft};"
    >
      <div class="scene-surface">
        ${renderArchetypeScene(scene, recipe, analysis, archetype)}
      </div>
    </div>
  `;
}

function chooseSceneArchetype(
  scene: OverlayScene,
  recipe: SceneRecipe,
  analysis: SceneAnalysis,
) {
  if (scene.sceneType === 'cta' || recipe.family === 'cta') return 'end-card' as const;
  if (recipe.family === 'metric' || scene.sceneType === 'stat-card') return 'stat-focus' as const;
  if (recipe.family === 'keyword' || scene.sceneType === 'keyword-focus') return 'hero-text' as const;
  return 'split-proof' as const;
}

function renderArchetypeScene(
  scene: OverlayScene,
  recipe: SceneRecipe,
  analysis: SceneAnalysis,
  archetype: 'hero-text' | 'split-proof' | 'stat-focus' | 'end-card',
) {
  if (archetype === 'end-card') {
    return renderEndCardScene(scene, recipe);
  }
  if (archetype === 'stat-focus') {
    return renderStatFocusScene(scene, recipe, analysis);
  }
  if (archetype === 'split-proof') {
    return renderSplitProofScene(scene, recipe, analysis);
  }
  return renderHeroTextScene(scene, recipe, analysis);
}

function renderHeroTextScene(scene: OverlayScene, recipe: SceneRecipe, analysis: SceneAnalysis) {
  const centered = scene.sceneType === 'keyword-focus' && analysis.shortPrimary;
  const primaryWordCount = scene.primaryText.trim().split(/\s+/).filter(Boolean).length;
  const isDense = primaryWordCount > 5 || scene.secondaryText.trim().split(/\s+/).filter(Boolean).length > 8;
  return `
    <div class="template-scene template-keyword ${centered ? 'centered' : ''}">
      <div class="template-copy ${centered ? 'centered' : ''}">
        ${renderCopyBlock(scene, recipe, analysis, {
          maxWidth: centered ? '15ch' : '20ch',
          headlineSize: centered ? 'clamp(42px, 6vw, 72px)' : 'clamp(20px, 2.9vw, 34px)',
          showSecondary: true,
          showTiming: recipe.family === 'device' || recipe.family === 'timeline',
          metricValue: null,
          ctaLabel: null,
        })}
      </div>
      <div class="template-visual">
        ${renderKeywordVisual(scene, recipe, isDense ? 'dense-copy' : primaryWordCount > 4 ? 'long-copy' : '')}
      </div>
    </div>
  `;
}

function renderSplitProofScene(scene: OverlayScene, recipe: SceneRecipe, analysis: SceneAnalysis) {
  const reverse = recipe.composition === 'right-heavy';
  return `
    <div class="template-scene template-${recipe.family === 'device' ? 'phone' : recipe.family === 'message' ? 'message' : 'browser'} ${reverse ? 'reverse' : ''}">
      <div class="template-copy">
        ${renderCopyBlock(scene, recipe, analysis, {
          maxWidth: recipe.family === 'message' ? '11ch' : '14ch',
          headlineSize: recipe.family === 'message' ? 'clamp(30px, 4.6vw, 54px)' : 'clamp(28px, 4.2vw, 48px)',
          showSecondary: true,
          showTiming: recipe.family === 'timeline' || recipe.family === 'device',
          metricValue: null,
          ctaLabel: null,
        })}
      </div>
      <div class="template-visual">
        ${renderLiteralVisual(scene, recipe, Math.min(2, analysis.shortPrimary ? 1 : 2))}
      </div>
    </div>
  `;
}

function renderStatFocusScene(scene: OverlayScene, recipe: SceneRecipe, analysis: SceneAnalysis) {
  return `
    <div class="template-scene template-proof">
      <div class="template-copy">
        ${renderCopyBlock(scene, recipe, analysis, {
          maxWidth: '13ch',
          headlineSize: 'clamp(32px, 4.8vw, 56px)',
          showSecondary: !analysis.shortPrimary,
          showTiming: false,
          metricValue: deriveMetricValue(scene, recipe),
          ctaLabel: null,
        })}
      </div>
      <div class="template-visual">
        ${renderProofVisual(scene, recipe)}
      </div>
    </div>
  `;
}

function renderEndCardScene(scene: OverlayScene, recipe: SceneRecipe) {
  const analysis = analyzeScene(scene);
  return `
    <div class="template-scene template-cta">
      <div class="template-copy centered">
        ${renderCopyBlock(scene, recipe, analysis, {
          maxWidth: '17ch',
          headlineSize: 'clamp(38px, 5.8vw, 72px)',
          showSecondary: true,
          showTiming: false,
          metricValue: null,
          ctaLabel: scene.accentLabel,
        })}
      </div>
      <div class="template-visual">
        ${renderCtaVisual(scene)}
      </div>
    </div>
  `;
}

function renderCopyBlock(
  scene: OverlayScene,
  recipe: SceneRecipe,
  analysis: SceneAnalysis,
  options: {
    maxWidth: string;
    headlineSize: string;
    showSecondary: boolean;
    showTiming: boolean;
    metricValue: string | null;
    ctaLabel: string | null;
  },
) {
  const layout = chooseTextHierarchyLayout(scene, analysis, options);
  const eyebrow = ensureRenderableText(scene.eyebrow, humanize(scene.sceneType));
  const primaryText = ensureRenderableText(scene.primaryText, 'Keep scrolling');
  const secondaryText = ensureRenderableText(scene.secondaryText, scene.visualCue);
  const timing = ensureRenderableText(scene.timing);
  const accentLabel = ensureRenderableText(options.ctaLabel || scene.accentLabel);
  const emphasisWord = ensureRenderableText(scene.emphasisWord);

  if (layout === 'sidebar-stack') {
    return `
      <div class="copy-stack hierarchy-sidebar" style="--text-max:${options.maxWidth}; --headline-max:${options.maxWidth};">
        <div class="sidebar-main">
          <div class="kicker-row anim">
            ${eyebrow ? `<span class="mini-kicker">${escapeHtml(eyebrow)}</span>` : ''}
            ${options.showTiming && timing ? `<span class="timing-pill">${escapeHtml(timing)}</span>` : ''}
          </div>
          ${options.metricValue ? `<div class="metric-hero anim delay-2">${escapeHtml(options.metricValue)}</div>` : ''}
          <h2 class="primary-copy anim delay-2" style="font-size:${options.headlineSize};">${escapeHtml(primaryText)}</h2>
        </div>
        <div class="sidebar-support">
          ${options.showSecondary && secondaryText ? `<p class="secondary-copy anim delay-3">${escapeHtml(secondaryText)}</p>` : ''}
          ${accentLabel ? `<div class="cta-action anim delay-4">${escapeHtml(accentLabel)} →</div>` : ''}
        </div>
      </div>
    `;
  }

  if (layout === 'split-emphasis') {
    return `
      <div class="copy-stack hierarchy-split" style="--text-max:${options.maxWidth}; --headline-max:${options.maxWidth};">
        <div class="kicker-row anim">
          ${eyebrow ? `<span class="mini-kicker">${escapeHtml(eyebrow)}</span>` : ''}
          ${options.showTiming && timing ? `<span class="timing-pill">${escapeHtml(timing)}</span>` : ''}
        </div>
        <h2 class="primary-copy anim delay-2" style="font-size:${options.headlineSize};">${escapeHtml(primaryText)}</h2>
        <div class="split-support anim delay-3">
          ${emphasisWord ? `<span class="emphasis-chip">${escapeHtml(emphasisWord)}</span>` : ''}
          ${options.showSecondary && secondaryText ? `<p class="secondary-copy">${escapeHtml(secondaryText)}</p>` : ''}
        </div>
        ${accentLabel ? `<div class="cta-action anim delay-4">${escapeHtml(accentLabel)} →</div>` : ''}
      </div>
    `;
  }

  if (layout === 'badge-accent') {
    return `
      <div class="copy-stack hierarchy-badge" style="--text-max:${options.maxWidth}; --headline-max:${options.maxWidth};">
        <div class="kicker-row anim">
          ${accentLabel ? `<span class="timing-pill">${escapeHtml(accentLabel)}</span>` : ''}
          ${options.showTiming && timing ? `<span class="mini-kicker">${escapeHtml(timing)}</span>` : ''}
        </div>
        ${options.metricValue ? `<div class="metric-hero anim delay-2">${escapeHtml(options.metricValue)}</div>` : ''}
        <h2 class="primary-copy anim delay-2" style="font-size:${options.headlineSize};">${escapeHtml(primaryText)}</h2>
        ${options.showSecondary && secondaryText ? `<p class="secondary-copy anim delay-3">${escapeHtml(secondaryText)}</p>` : ''}
      </div>
    `;
  }

  if (layout === 'centered-block') {
    return `
      <div class="copy-stack hierarchy-centered" style="--text-max:${options.maxWidth}; --headline-max:${options.maxWidth};">
        <div class="kicker-row anim">
          ${eyebrow ? `<span class="mini-kicker">${escapeHtml(eyebrow)}</span>` : ''}
          ${options.showTiming && timing ? `<span class="timing-pill">${escapeHtml(timing)}</span>` : ''}
        </div>
        ${options.metricValue ? `<div class="metric-hero anim delay-2">${escapeHtml(options.metricValue)}</div>` : ''}
        <h2 class="primary-copy anim delay-2" style="font-size:${options.headlineSize};">${escapeHtml(primaryText)}</h2>
        ${options.showSecondary && secondaryText ? `<p class="secondary-copy anim delay-3">${escapeHtml(secondaryText)}</p>` : ''}
        ${accentLabel ? `<div class="cta-action anim delay-4">${escapeHtml(accentLabel)} →</div>` : ''}
      </div>
    `;
  }

  return `
    <div class="copy-stack" style="--text-max:${options.maxWidth}; --headline-max:${options.maxWidth};">
      <div class="kicker-row anim">
        ${eyebrow ? `<span class="mini-kicker">${escapeHtml(eyebrow)}</span>` : ''}
        ${options.showTiming && timing ? `<span class="timing-pill">${escapeHtml(timing)}</span>` : ''}
      </div>
      ${options.metricValue ? `<div class="metric-hero anim delay-2">${escapeHtml(options.metricValue)}</div>` : ''}
      <h2 class="primary-copy anim delay-2" style="font-size:${options.headlineSize};">${escapeHtml(primaryText)}</h2>
      ${options.showSecondary && secondaryText ? `<p class="secondary-copy anim delay-3">${escapeHtml(secondaryText)}</p>` : ''}
      ${accentLabel ? `<div class="cta-action anim delay-4">${escapeHtml(accentLabel)} →</div>` : ''}
    </div>
  `;
}

function renderKeywordVisual(scene: OverlayScene, recipe: SceneRecipe, densityClass = '') {
  return `
    <div class="keyword-backdrop">
      <div class="keyword-beam-wide"></div>
      <div class="keyword-backdrop-word ${densityClass}" style="opacity:0.22;">${escapeHtml(scene.emphasisWord || scene.accentLabel || recipe.dominantObject)}</div>
    </div>
  `;
}

function renderLiteralVisual(scene: OverlayScene, recipe: SceneRecipe, _supportBudget: number) {
  if (recipe.family === 'device') {
    const deviceBody = ensureRenderableText(parseDeviceCue(scene), scene.secondaryText || scene.visualCue || 'New signal received');
    return `
      <div class="phone-glow-wrap">
        <div class="layer-glow" style="position:absolute; inset:8% auto auto 50%; transform:translateX(-50%); --glow-size:260px;"></div>
        <div class="phone-lockscreen">
          <div class="phone-time">${escapeHtml(extractTimeChip(scene.visualCue) || '9:41')}</div>
          <div class="phone-alert">
            <strong>${escapeHtml(ensureRenderableText(scene.eyebrow, 'Incoming'))}</strong>
            <span>${escapeHtml(deviceBody)}</span>
          </div>
        </div>
      </div>
    `;
  }

  if (recipe.family === 'message') {
    const bubbles = buildMessageBubbles(scene);

    return `
      <div class="message-column">
        ${bubbles}
      </div>
    `;
  }

  if (recipe.family === 'timeline') {
    const timelinePoints = buildTimelinePoints(scene);
    return `
      <div class="proof-board">
        <div class="proof-ring"></div>
        <div class="timeline-points">${timelinePoints}</div>
      </div>
    `;
  }

  if (recipe.family === 'grid') {
    const panels = buildGridPanels(scene);
    return `<div class="grid-content-stack">${panels}</div>`;
  }

  const browserLines = buildBrowserLines(scene);
  const sideNote = ensureRenderableText(scene.accentLabel, scene.eyebrow || 'Proof');

  return `
    <div class="browser-frame-wide">
      <div class="browser-wide-top"><i></i><i></i><i></i></div>
      <div class="browser-wide-body">
        <div class="browser-content-stack">
          ${browserLines}
        </div>
        <div class="browser-side-note">
          <strong>${escapeHtml(ensureRenderableText(scene.eyebrow, 'Overlay'))}</strong>
          <span>${escapeHtml(sideNote)}</span>
        </div>
      </div>
    </div>
  `;
}

function renderProofVisual(scene: OverlayScene, _recipe: SceneRecipe) {
  const statLabel = ensureRenderableText(scene.eyebrow, 'Signal');
  const statValue = deriveMetricValue(scene, _recipe) || emphasizeNumeric(scene.primaryText) || '42%';
  const statBody = ensureRenderableText(scene.secondaryText, scene.visualCue);
  return `
    <div class="proof-board proof-rich">
      <div class="proof-ring"></div>
      <div class="proof-note">
        <strong>${escapeHtml(statLabel)}</strong>
        <span>${escapeHtml(statBody)}</span>
        <span class="stat-value">${escapeHtml(statValue)}</span>
      </div>
    </div>
  `;
}

function renderCtaVisual(scene: OverlayScene) {
  const ctaLabel = ensureRenderableText(scene.accentLabel, scene.primaryText || 'Take action');
  return `
    <div class="cta-backdrop">
      <div class="beacon-rings" style="position:relative; width:min(38%, 220px); margin:0 auto;"></div>
      <div class="cta-badge">${escapeHtml(ctaLabel)} →</div>
    </div>
  `;
}

function chooseTextHierarchyLayout(
  scene: OverlayScene,
  _analysis: SceneAnalysis,
  options: {
    showSecondary: boolean;
    metricValue: string | null;
    ctaLabel: string | null;
  },
): TextHierarchyLayout {
  if (scene.sceneType === 'cta' || options.ctaLabel) return 'badge-accent';
  if (scene.sceneType === 'keyword-focus' || scene.sceneType === 'punch-statement') return 'centered-block';
  if (scene.sceneType === 'stat-card' || options.metricValue) return 'sidebar-stack';
  if (scene.sceneType === 'split-layout' || scene.sceneType === 'proof-demo') return 'sidebar-stack';
  if (scene.sceneType === 'stacked-kinetic') return 'split-emphasis';
  if (!options.showSecondary) return 'centered-block';
  return 'headline-focus';
}

function ensureRenderableText(value?: string | null, fallback = '') {
  const text = `${value || ''}`.trim();
  if (text) return text;
  return fallback.trim();
}

function parseDeviceCue(scene: OverlayScene) {
  const cue = scene.visualCue;
  const messageMatch = cue.match(/(?:message|alert|notification)[:\-\s]+(.+)$/i);
  if (messageMatch?.[1]) return messageMatch[1].trim();
  return cue;
}

function buildMessageBubbles(scene: OverlayScene) {
  const candidates = [scene.primaryText, scene.secondaryText, scene.visualCue]
    .map((line) => ensureRenderableText(line))
    .filter(Boolean)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .slice(0, 3);

  while (candidates.length < 3) {
    candidates.push(candidates[candidates.length - 1] || 'Keep this moving.');
  }

  return candidates
    .map((line, index) => `
      <div class="message-bubble${index === 1 ? ' alt' : ''}">
        <strong>${escapeHtml(index === 0 ? 'Operator' : index === 1 ? 'Signal' : 'Action')}</strong>
        <span>${escapeHtml(line)}</span>
      </div>
    `)
    .join('');
}

function buildTimelinePoints(scene: OverlayScene) {
  const seeds = [scene.timing, scene.eyebrow, scene.accentLabel, scene.emphasisWord]
    .map((value) => ensureRenderableText(value))
    .filter(Boolean)
    .slice(0, 3);
  const points = seeds.length ? seeds : ['Now', 'Next', 'Result'];

  return points
    .map(
      (label, index) => `
        <span class="timeline-point${index === 1 ? ' active' : ''}">
          ${escapeHtml(label)}
        </span>
      `,
    )
    .join('');
}

function buildGridPanels(scene: OverlayScene) {
  const source = [scene.primaryText, scene.secondaryText, scene.visualCue]
    .join(' | ')
    .split(/[|\.;]/)
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 4);

  while (source.length < 4) {
    source.push(source[source.length - 1] || 'Signal block');
  }

  return source
    .map(
      (label, index) => `
        <div class="grid-panel${index === 1 ? ' alt' : ''}">
          <strong>${escapeHtml(`Block ${index + 1}`)}</strong>
          <span>${escapeHtml(label)}</span>
        </div>
      `,
    )
    .join('');
}

function buildBrowserLines(scene: OverlayScene) {
  const lines = [scene.primaryText, scene.secondaryText, scene.visualCue]
    .join(' ')
    .split(/[\.;]/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 6);

  while (lines.length < 4) {
    lines.push(lines[lines.length - 1] || 'Workflow step');
  }

  return lines
    .map((line, index) => {
      const widthClass = index % 3 === 0 ? 'long' : index % 3 === 1 ? 'medium' : 'short';
      return `
        <div class="browser-row">
          <div class="browser-bar ${widthClass}"></div>
          <span>${escapeHtml(line)}</span>
        </div>
      `;
    })
    .join('');
}

function emphasizeNumeric(value: string) {
  return value.match(/\b(?:\$\d+[\d,.]*|\d+%|\d+(?:\.\d+)?[xX])\b/)?.[0] || '';
}

function extractTimeChip(value: string) {
  return value.match(/\b\d{1,2}:\d{2}(?:am|pm)?\b/i)?.[0] || '';
}


function renderFloatingDots(recipe: SceneRecipe) {
  const dotCount = Math.max(3, Math.min(5, recipe.supportCount + 1));
  const dots = Array.from({ length: dotCount }, (_, index) => {
    const left = 18 + ((recipe.seed + index * 19) % 64);
    const top = 18 + ((recipe.seed + index * 23) % 58);
    const size = 6 + ((recipe.seed + index) % 5);
    return `<i style="position:absolute; left:${left}%; top:${top}%; width:${size}px; height:${size}px; border-radius:999px; background:rgba(255,255,255,0.14); animation:blinkDot ${2.2 + index * 0.2}s ease-in-out infinite; animation-delay:${index * 0.2}s;"></i>`;
  }).join('');

  return `<div class="scene-motif">${dots}</div>`;
}

function buildSceneRecipe(scene: OverlayScene): SceneRecipe {
  const seed = hashString(`${scene.timing}|${scene.primaryText}|${scene.visualCue}|${scene.visualType}|${scene.sceneType}`);
  const analysis = analyzeScene(scene);
  const family = inferSceneFamily(scene, analysis);
  const composition = chooseComposition(scene, family, analysis, seed);
  const textPlacement = chooseTextPlacement(scene, family, composition, seed, analysis);
  const motionPattern = chooseMotionPattern(scene, family, seed);
  const supportStyle = chooseSupportStyle(family, seed);
  const supportCount = Math.max(2, Math.min(4, analysis.supportingElements.length || 2 + (seed % 3)));
  const depth = choose(['flat', 'layered', 'deep'] as const, seed + 2);
  const align = textPlacement === 'center' || textPlacement === 'top-center' ? 'center' : 'left';
  const { accent, accentSoft, tintClass } = choosePalette(seed, family);
  const dominantObject = deriveDominantObject(scene, family, analysis);
  const contrastStrategy = chooseContrastStrategy(family, analysis);

  return {
    seed,
    family,
    dominantObject,
    composition,
    textPlacement,
    motionPattern,
    supportStyle,
    supportCount,
    depth,
    align,
    accent,
    accentSoft,
    tintClass,
    supportingElements: analysis.supportingElements,
    contrastStrategy,
    cueSpecificity: analysis.cueSpecificity,
  };
}

function buildSceneLayoutPlan(
  scene: OverlayScene,
  recipe: SceneRecipe,
  analysis: SceneAnalysis,
): SceneLayoutPlan {
  const renderIntent = deriveRenderIntent(scene, recipe.family, analysis);
  const textDensity = deriveTextDensity(scene, analysis);
  const typeFirst = renderIntent === 'text-hero' || renderIntent === 'proof-stat' || renderIntent === 'cta-endcard';
  const supportBudget =
    textDensity === 'high' ? 0
      : textDensity === 'medium' ? 1
      : 2;
  const layoutMode = chooseLayoutMode(renderIntent, recipe, analysis, typeFirst);
  const objectOpacity = layoutMode === 'centered-hero' ? 0.16 : typeFirst ? 0.56 : 0.92;
  const objectScale = textDensity === 'high' ? 0.84 : typeFirst ? 0.92 : 0.98;
  const textMaxWidth =
    layoutMode === 'centered-hero' ? '17ch'
      : typeFirst ? '18ch'
      : '15ch';
  const headlineSize =
    textDensity === 'high'
      ? 'clamp(22px, 3.4vw, 38px)'
      : typeFirst
        ? 'clamp(28px, 4.4vw, 52px)'
        : 'clamp(24px, 3.8vw, 42px)';

  return {
    renderIntent,
    layoutMode,
    textDensity,
    supportBudget,
    typeFirst,
    textMaxWidth,
    headlineSize,
    objectScale,
    objectOpacity,
    showSecondary: textDensity !== 'high' || typeFirst,
    showAccentChip: false,
    objectClassName: renderIntent === 'text-hero' || renderIntent === 'cta-endcard' ? 'background-object' : 'foreground-object',
  };
}

function deriveRenderIntent(
  scene: OverlayScene,
  family: SceneVisualFamily,
  analysis: SceneAnalysis,
): SceneRenderIntent {
  if (scene.sceneType === 'cta' || family === 'cta') return 'cta-endcard';
  if (family === 'message') return 'message-stack';
  if (family === 'browser') return 'workflow-surface';
  if (family === 'metric') return 'proof-stat';
  if (family === 'device') return 'device-moment';
  if (family === 'timeline') return 'timeline-beat';
  if (family === 'keyword' || analysis.shortPrimary || scene.sceneType === 'punch-statement') return 'text-hero';
  return 'workflow-surface';
}

function deriveTextDensity(scene: OverlayScene, analysis: SceneAnalysis): SceneTextDensity {
  const primaryWords = scene.primaryText.trim().split(/\s+/).filter(Boolean).length;
  const secondaryWords = scene.secondaryText.trim().split(/\s+/).filter(Boolean).length;
  const score = primaryWords + Math.ceil(secondaryWords / 2) + (analysis.cueSpecificity === 'high' ? 1 : 0);
  if (score >= 16) return 'high';
  if (score >= 10) return 'medium';
  return 'low';
}

function chooseLayoutMode(
  renderIntent: SceneRenderIntent,
  recipe: SceneRecipe,
  analysis: SceneAnalysis,
  typeFirst: boolean,
): SceneLayoutMode {
  if (renderIntent === 'cta-endcard') return 'centered-hero';
  if (renderIntent === 'text-hero') return analysis.shortPrimary ? 'centered-hero' : 'text-left-object-right';
  if (renderIntent === 'proof-stat') return typeFirst ? 'text-left-object-right' : 'top-text-bottom-object';
  if (renderIntent === 'timeline-beat') return 'top-text-bottom-object';
  if (renderIntent === 'device-moment') return recipe.composition === 'left-heavy' ? 'text-right-object-left' : 'text-left-object-right';
  if (renderIntent === 'message-stack') return recipe.composition === 'right-heavy' ? 'text-left-object-right' : 'text-right-object-left';
  return recipe.composition === 'right-heavy' ? 'text-right-object-left' : 'text-left-object-right';
}

function copyAlignmentClass(plan: SceneLayoutPlan, recipe: SceneRecipe) {
  if (plan.layoutMode === 'centered-hero') return 'align-center';
  if (plan.layoutMode === 'top-text-bottom-object') return 'align-top';
  if (plan.layoutMode === 'bottom-text-top-object') return 'align-bottom';
  return recipe.align === 'center' ? 'align-center' : 'align-top';
}

function analyzeScene(scene: OverlayScene): SceneAnalysis {
  const cueText = `${scene.visualCue}`.toLowerCase();
  const fullText = `${cueText} ${scene.primaryText} ${scene.secondaryText}`.toLowerCase();
  const cueWords = extractRenderableTerms(cueText, 5);
  const supportingElements = buildSupportingElements(scene, cueWords);
  const specificityScore = cueWords.length
    + (/\b\d{1,2}:\d{2}(?:am|pm)?\b/i.test(cueText) ? 1 : 0)
    + (/\b\d+%|\$\d+/i.test(cueText) ? 1 : 0);

  return {
    fullText,
    cueText,
    cueWords,
    supportingElements,
    cueSpecificity: specificityScore >= 4 ? 'high' : specificityScore >= 2 ? 'medium' : 'low',
    hasTime: /\b\d{1,2}:\d{2}(?:am|pm)?\b/i.test(fullText),
    hasPercent: /\b\d+%/i.test(fullText),
    hasMoney: /\$\d+/i.test(fullText),
    hasDevice: /\b(phone|lockscreen|notification|unlock|wake)\b/i.test(fullText),
    hasMessage: /\b(slack|message|thread|alert|chat|inbox|shipment)\b/i.test(fullText),
    hasInterface: /\b(browser|dashboard|workflow|demo|interface|tab|screen|app)\b/i.test(fullText),
    hasStat: /\b(proof|cost|metric|percent|roi|hours|stat|loop)\b/i.test(fullText),
    hasCta: /\b(sign up|get started|book|apply|cta|start now|request)\b/i.test(fullText),
    shortPrimary: scene.primaryText.trim().split(/\s+/).length <= 5,
  };
}

function inferSceneFamily(scene: OverlayScene, analysis: SceneAnalysis): SceneVisualFamily {
  const fullText = analysis.fullText;
  const scores: Record<SceneVisualFamily, number> = {
    device: 0,
    message: 0,
    browser: 0,
    metric: 0,
    keyword: 0,
    timeline: 0,
    cta: 0,
    grid: 0,
  };

  addKeywordScore(scores, 'device', fullText, ['phone', 'lockscreen', 'screen lighting', 'screen glow', 'notification', 'unlock', 'wake']);
  addKeywordScore(scores, 'message', fullText, ['slack', 'message', 'thread', 'alert', 'shipment', 'ops', 'chat']);
  addKeywordScore(scores, 'browser', fullText, ['browser', 'workflow', 'dashboard', 'demo', 'callout', 'interface', 'tab']);
  addKeywordScore(scores, 'metric', fullText, ['proof', 'cost', 'metric', 'percent', '%', 'teams', 'stat', 'roi', 'hours']);
  addKeywordScore(scores, 'keyword', fullText, ['keyword', 'spotlight', 'miss', 'hidden', 'focus', 'word']);
  addKeywordScore(scores, 'timeline', fullText, ['morning', 'timeline', 'tuesday', 'day', '7:43', '7:43am', 'schedule']);
  addKeywordScore(scores, 'cta', fullText, ['cta', 'book', 'apply', 'now', 'start', 'sign up', 'get started']);

  if (scene.sceneType === 'cta') scores.cta += 3;
  if (scene.sceneType === 'proof-demo') scores.browser += 2;
  if (scene.sceneType === 'stat-card') scores.metric += 2;
  if (scene.sceneType === 'keyword-focus') scores.keyword += 2;

  if (analysis.hasDevice) scores.device += 3;
  if (analysis.hasMessage) scores.message += 2;
  if (analysis.hasInterface) scores.browser += 2;
  if (analysis.hasStat || analysis.hasPercent || analysis.hasMoney) scores.metric += 2;
  if (analysis.hasTime) scores.timeline += 2;
  if (analysis.hasCta) scores.cta += 3;

  if (scene.visualType === 'phone-glow' && analysis.hasDevice) scores.device += 1;
  if (scene.visualType === 'message-burst') scores.message += 1;
  if (scene.visualType === 'browser-workflow') scores.browser += 1;
  if (scene.visualType === 'metric-pulse') scores.metric += 1;
  if (scene.visualType === 'keyword-beam') scores.keyword += 1;
  if (scene.visualType === 'timeline-ripple') scores.timeline += 1;
  if (scene.visualType === 'cta-signal') scores.cta += 1;
  if (scene.visualType === 'grid-panels') scores.grid += 1;

  const best = (Object.entries(scores) as Array<[SceneVisualFamily, number]>)
    .sort((left, right) => right[1] - left[1])[0];

  if (!best || best[1] <= 0) {
    return analysis.shortPrimary ? 'keyword' : scene.sceneType === 'cta' ? 'cta' : 'grid';
  }

  return best[0];
}

function addKeywordScore(
  scores: Record<SceneVisualFamily, number>,
  family: SceneVisualFamily,
  text: string,
  keywords: string[],
) {
  keywords.forEach((keyword) => {
    if (text.includes(keyword)) {
      scores[family] += 2;
    }
  });
}

function chooseTextPlacement(
  scene: OverlayScene,
  family: SceneVisualFamily,
  composition: SceneRecipe['composition'],
  seed: number,
  analysis: SceneAnalysis,
): SceneRecipe['textPlacement'] {
  if (family === 'cta') return composition === 'centered' || composition === 'stacked' ? 'center' : 'middle-left';
  if (family === 'keyword') return composition === 'centered' ? 'center' : 'bottom-left';
  if (family === 'device') return composition === 'centered' ? 'top-center' : 'middle-left';
  if (family === 'message') return composition === 'stacked' ? 'top-left' : 'middle-left';
  if (family === 'browser') return analysis.shortPrimary || seed % 2 === 0 ? 'top-left' : 'middle-left';
  if (family === 'metric') return composition === 'centered' ? 'center' : 'top-left';
  if (family === 'timeline') return analysis.hasTime ? 'top-left' : 'middle-left';
  if (scene.position === 'center') return 'center';
  if (scene.position.startsWith('top')) return scene.position === 'top-center' ? 'top-center' : 'top-left';
  if (scene.position.startsWith('bottom')) return 'bottom-left';
  return 'middle-left';
}

function chooseComposition(
  scene: OverlayScene,
  family: SceneVisualFamily,
  analysis: SceneAnalysis,
  seed: number,
): SceneRecipe['composition'] {
  if (family === 'cta') return 'centered';
  if (family === 'device') return analysis.hasTime ? 'right-heavy' : choose(['left-heavy', 'centered'] as const, seed);
  if (family === 'message') return analysis.cueSpecificity === 'high' ? 'split' : 'stacked';
  if (family === 'browser') return analysis.shortPrimary ? 'split' : choose(['left-heavy', 'right-heavy', 'split'] as const, seed);
  if (family === 'metric') return analysis.shortPrimary ? 'centered' : choose(['left-heavy', 'right-heavy'] as const, seed);
  if (family === 'keyword') return analysis.shortPrimary ? 'centered' : 'left-heavy';
  if (family === 'timeline') return analysis.hasTime ? 'stacked' : 'split';
  if (scene.layout === 'center-stack') return 'centered';
  if (scene.layout === 'split-left' || scene.layout === 'split-right') return 'split';
  return choose(['left-heavy', 'right-heavy', 'stacked'] as const, seed);
}

function chooseMotionPattern(
  scene: OverlayScene,
  family: SceneVisualFamily,
  seed: number,
): SceneRecipe['motionPattern'] {
  if (family === 'message') return 'stack-rise';
  if (family === 'browser') return 'sweep';
  if (family === 'metric' || family === 'cta') return 'pulse';
  if (family === 'timeline') return 'ticker';
  if (scene.animationIn === 'punch-in') return 'beacon';
  return choose(['drift', 'pulse', 'sweep'] as const, seed + 3);
}

function chooseSupportStyle(family: SceneVisualFamily, seed: number): SceneRecipe['supportStyle'] {
  if (family === 'message') return 'threads';
  if (family === 'browser') return 'chips';
  if (family === 'metric') return 'bars';
  if (family === 'cta') return 'rings';
  if (family === 'grid') return 'panels';
  return choose(['chips', 'cards', 'panels'] as const, seed + 4);
}

function chooseContrastStrategy(
  family: SceneVisualFamily,
  analysis: SceneAnalysis,
): SceneRecipe['contrastStrategy'] {
  if (family === 'keyword' || family === 'metric' || analysis.shortPrimary) return 'type-first';
  return 'object-first';
}

function deriveDominantObject(scene: OverlayScene, family: SceneVisualFamily, analysis: SceneAnalysis) {
  const cue = scene.visualCue.toLowerCase();
  if (family === 'device') return cue.includes('lockscreen') ? 'lockscreen' : analysis.hasTime ? 'time signal' : 'phone signal';
  if (family === 'message') return cue.includes('shipment') ? 'shipment thread' : 'message stack';
  if (family === 'browser') return cue.includes('dashboard') ? 'dashboard crop' : 'workflow surface';
  if (family === 'metric') return cue.includes('%') || analysis.hasPercent ? 'percentage stat' : analysis.hasMoney ? 'cost figure' : 'proof card';
  if (family === 'keyword') return scene.emphasisWord;
  if (family === 'timeline') return analysis.hasTime ? 'time marker' : 'timeline';
  if (family === 'cta') return 'cta beacon';
  return 'panel stack';
}

function deriveMetricValue(scene: OverlayScene, recipe: SceneRecipe) {
  const percent = scene.visualCue.match(/\b\d+%/);
  if (percent?.[0]) return percent[0];
  const money = scene.visualCue.match(/\$\d+(?:k|m)?/i);
  if (money?.[0]) return money[0];
  if (scene.visualCue.match(/\b\d{1,2}:\d{2}(?:am|pm)?\b/i)?.[0]) {
    return scene.visualCue.match(/\b\d{1,2}:\d{2}(?:am|pm)?\b/i)?.[0] || '7:43am';
  }
  return `${18 + (recipe.seed % 68)}%`;
}

function buildSupportingElements(scene: OverlayScene, cueWords: string[]) {
  const explicit = [
    scene.accentLabel,
    scene.emphasisWord,
    ...cueWords,
    extractRenderableTerms(scene.secondaryText, 2),
  ]
    .flat()
    .map((item) => item.trim())
    .filter(Boolean);

  return Array.from(new Set(explicit)).slice(0, 4);
}

function extractRenderableTerms(value: string, limit: number) {
  const stopwords = new Set([
    'with',
    'from',
    'that',
    'this',
    'your',
    'their',
    'there',
    'about',
    'into',
    'after',
    'before',
    'while',
    'just',
    'more',
    'than',
    'then',
    'when',
    'what',
    'show',
    'make',
    'feel',
    'through',
    'another',
    'native',
    'clean',
    'proof',
    'scene',
  ]);

  return value
    .toLowerCase()
    .replace(/[^a-z0-9%\s:-]/g, ' ')
    .split(/\s+/)
    .map((item) => item.trim())
    .filter((item) => item.length >= 3 && !stopwords.has(item))
    .slice(0, limit)
    .map(humanize);
}

function choosePalette(seed: number, family: SceneVisualFamily) {
  const palettes = [
    { accent: '#efc26e', accentSoft: 'rgba(239,194,110,0.18)' },
    { accent: '#d47b57', accentSoft: 'rgba(212,123,87,0.18)' },
    { accent: '#83b7d8', accentSoft: 'rgba(131,183,216,0.16)' },
    { accent: '#8cc7b1', accentSoft: 'rgba(140,199,177,0.16)' },
  ];
  const palette =
    family === 'cta'
      ? palettes[1]
      : family === 'browser'
        ? palettes[2]
        : family === 'metric'
          ? palettes[(seed + 1) % palettes.length]
          : palettes[seed % palettes.length];
  const tintClass =
    family === 'device' ? 'tint-device'
      : family === 'browser' ? 'tint-browser'
      : family === 'metric' ? 'tint-metric'
      : family === 'keyword' ? 'tint-keyword'
      : family === 'timeline' ? 'tint-timeline'
      : family === 'cta' ? 'tint-cta'
      : 'tint-grid';

  return { ...palette, tintClass };
}

function renderDocument(input: { title: string; content: string; bodyClass: string }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(input.title)}</title>
  <style>${SHARED_STYLES}</style>
</head>
<body class="${input.bodyClass}">
  ${input.content}
</body>
</html>`;
}

function buildSceneId(scene: OverlayScene, index: number) {
  return `scene-${index + 1}-${slugify(scene.primaryText || scene.visualCue || scene.timing)}`;
}

function toAnimationName(animation: OverlayScene['animationIn']) {
  if (animation === 'scale-blur-in') return 'scaleBlurIn';
  if (animation === 'slide-up') return 'slideUp';
  if (animation === 'stagger-reveal') return 'staggerReveal';
  if (animation === 'word-swap') return 'wordSwap';
  if (animation === 'highlight-flash') return 'highlightFlash';
  return 'punchIn';
}

function choose<T>(items: readonly T[], seed: number) {
  return items[Math.abs(seed) % items.length];
}

function trimWords(value: string, maxWords: number) {
  const normalized = value.replace(/\s+/g, ' ').trim();
  if (!normalized) return '';
  return normalized.split(' ').slice(0, maxWords).join(' ');
}

function hashString(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) | 0;
  }
  return Math.abs(hash);
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 32) || 'scene';
}

function humanize(value: string) {
  return value
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
