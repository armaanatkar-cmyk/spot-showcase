import { useState } from 'react';
import { Check, Copy, Plug, X } from 'lucide-react';
import {
  OPENCLAW_EVENT_TYPES,
  OpenClawConnection,
  OpenClawEventType,
  WorkspaceStore,
} from '../../types';
import { connectionModeLabel } from '../../lib/openclaw/activity';
import {
  enableOpenClawLive,
  isOpenClawActive,
  isOpenClawReadyToNotify,
} from '../../lib/openclaw/connection';
import { fetchOpenClawStatus } from '../../lib/openclaw/openclawApi';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { ScrollArea } from '../ui/scroll-area';
import { DEFAULT_OPENCLAW_GATEWAY_URL } from '../../lib/openclaw/constants';
import { cn } from '../../lib/utils';

const EVENT_LABELS: Record<OpenClawEventType, string> = {
  clarification_needed: 'Clarifications needed',
  stage_complete: 'Pipeline stage complete',
  approval_needed: 'Approval needed',
  pipeline_stuck: 'Pipeline stuck (20+ min)',
  onboarding_complete: 'Brand setup complete',
  error: 'Errors',
};

const SETUP_STEPS = [
  'Run OpenClaw gateway on the same machine as Spot (default port 18789).',
  'Paste gateway URL + token below, then test the connection.',
  'Install the Spot skill from integrations/openclaw/ and set SPOT_OPENCLAW_SECRET.',
  'Keep Spot open when you queue pipeline stages from chat.',
];

type OpenClawSettingsCardProps = {
  connection: OpenClawConnection;
  activity: WorkspaceStore['openClawActivity'];
  onChange: (connection: OpenClawConnection) => void;
  onClose: () => void;
};

export function OpenClawSettingsCard({
  connection,
  activity,
  onChange,
  onClose,
}: OpenClawSettingsCardProps) {
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [copied, setCopied] = useState(false);

  const enabled = isOpenClawActive(connection);
  const readyToNotify = isOpenClawReadyToNotify(connection);

  function patch(partial: Partial<OpenClawConnection>) {
    onChange({ ...connection, ...partial });
  }

  function toggleNotify(event: OpenClawEventType) {
    patch({
      notifyOn: {
        ...connection.notifyOn,
        [event]: !connection.notifyOn[event],
      },
    });
  }

  function setEnabled(on: boolean) {
    if (on) {
      onChange(enableOpenClawLive(connection));
    } else {
      onChange({ ...connection, mode: 'off' });
    }
  }

  async function handleTestGateway() {
    setChecking(true);
    setStatusMessage(null);
    try {
      const result = await fetchOpenClawStatus(connection);
      setStatusMessage(result.message);
      patch({
        lastTestAt: new Date().toISOString(),
        lastTestOk: result.gatewayOk ?? result.ok,
      });
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : 'Could not reach Spot server');
      patch({ lastTestAt: new Date().toISOString(), lastTestOk: false });
    } finally {
      setChecking(false);
    }
  }

  async function copySecret() {
    if (!connection.spotCommandSecret) return;
    try {
      await navigator.clipboard.writeText(connection.spotCommandSecret);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  function handleRegenerateSecret() {
    onChange({
      ...connection,
      spotCommandSecret: crypto.randomUUID().replace(/-/g, ''),
    });
  }

  return (
    <div className="spot-openclaw-panel mx-auto flex max-h-[min(90vh,920px)] w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#1c1b1a] text-white shadow-[0_24px_80px_rgba(0,0,0,0.55)]">
      <header className="flex items-start justify-between gap-4 border-b border-white/10 px-6 py-5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#d97757]/25 text-[#f0a88a]">
            <Plug className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">OpenClaw</h2>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-white/65">
              Connect your OpenClaw agent so Spot can notify you on WhatsApp, Slack, or Telegram — and
              so you can start videos or check status from chat.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 rounded-lg p-2 text-white/55 transition hover:bg-white/10 hover:text-white"
          aria-label="Close OpenClaw settings"
        >
          <X className="h-5 w-5" />
        </button>
      </header>

      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-6">
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/12 bg-white/[0.03] px-4 py-4">
          <div>
            <p className="text-sm font-medium text-white">OpenClaw integration</p>
            <p className="mt-0.5 text-xs text-white/50">
              Status: {connectionModeLabel(connection)}
              {readyToNotify ? ' · ready to send notifications' : enabled ? ' · add gateway token to notify' : ''}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            onClick={() => setEnabled(!enabled)}
            className={cn(
              'relative h-8 w-14 shrink-0 rounded-full transition',
              enabled ? 'bg-[#d97757]' : 'bg-white/15',
            )}
          >
            <span
              className={cn(
                'absolute top-1 h-6 w-6 rounded-full bg-white shadow transition',
                enabled ? 'left-7' : 'left-1',
              )}
            />
          </button>
        </section>

        {enabled ? (
          <section className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-white/55">Setup</p>
            <div className="grid gap-x-8 gap-y-2 text-sm text-white/65 md:grid-cols-2">
              {SETUP_STEPS.map((step, index) => (
                <p key={step} className="flex gap-2">
                  <span className="shrink-0 font-medium text-white/40">{index + 1}.</span>
                  <span>{step}</span>
                </p>
              ))}
            </div>
          </section>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
          <div className="space-y-6">
            {enabled ? (
              <>
                <section className="space-y-3 rounded-xl border border-white/12 bg-white/[0.03] p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/55">Gateway</p>
                  <p className="text-sm text-white/60">
                    Spot server talks to OpenClaw locally (same machine recommended). Notifications go
                    to your main agent session.
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block space-y-1.5 sm:col-span-1">
                      <span className="text-xs text-white/50">Gateway URL</span>
                      <Input
                        value={connection.gatewayUrl}
                        onChange={(e) => patch({ gatewayUrl: e.target.value })}
                        placeholder={DEFAULT_OPENCLAW_GATEWAY_URL}
                        className="border-white/15 bg-[#2a2928] text-white placeholder:text-white/30"
                      />
                    </label>
                    <label className="block space-y-1.5 sm:col-span-1">
                      <span className="text-xs text-white/50">Gateway token</span>
                      <Input
                        type="password"
                        value={connection.gatewayToken}
                        onChange={(e) => patch({ gatewayToken: e.target.value })}
                        placeholder="From openclaw config / gateway.token"
                        autoComplete="off"
                        className="border-white/15 bg-[#2a2928] text-white placeholder:text-white/30"
                      />
                    </label>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="border-white/20 bg-white/10 text-white hover:bg-white/16"
                    disabled={checking}
                    onClick={() => void handleTestGateway()}
                  >
                    {checking ? 'Testing…' : 'Test gateway connection'}
                  </Button>
                  {statusMessage ? (
                    <p
                      className={cn(
                        'text-sm',
                        connection.lastTestOk ? 'text-emerald-400/90' : 'text-red-300/90',
                      )}
                    >
                      {statusMessage}
                    </p>
                  ) : null}
                </section>

                <section className="space-y-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/55">
                    Command secret (OpenClaw → Spot)
                  </p>
                  <p className="text-sm text-white/60">
                    OpenClaw skill env: <span className="font-mono text-white/75">SPOT_OPENCLAW_SECRET</span>
                    {' · '}
                    <span className="font-mono text-white/75">SPOT_BASE_URL</span> (Spot server, e.g. :8787)
                  </p>
                  <div className="flex flex-wrap items-stretch gap-2">
                    <p className="min-w-0 flex-1 break-all rounded-lg border border-white/10 bg-black/25 px-3 py-2.5 font-mono text-xs leading-relaxed text-white/85">
                      {connection.spotCommandSecret}
                    </p>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="shrink-0 gap-1.5 border-white/20 bg-white/10 text-white hover:bg-white/16"
                      onClick={() => void copySecret()}
                    >
                      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copied ? 'Copied' : 'Copy'}
                    </Button>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="border-white/20 bg-white/10 text-white hover:bg-white/16"
                    onClick={handleRegenerateSecret}
                  >
                    Regenerate secret
                  </Button>
                </section>
              </>
            ) : (
              <p className="rounded-xl border border-dashed border-white/15 px-4 py-8 text-center text-sm text-white/45">
                Turn on OpenClaw to configure your gateway and command secret.
              </p>
            )}
          </div>

          <div className="space-y-6">
            <section>
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-white/55">
                Notify me when
              </p>
              {!enabled ? (
                <p className="text-sm text-white/45">Turn on OpenClaw to configure notifications.</p>
              ) : !connection.gatewayToken.trim() ? (
                <p className="text-sm text-amber-200/80">
                  Add your gateway token to enable outbound notifications.
                </p>
              ) : null}
              <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                {OPENCLAW_EVENT_TYPES.map((event) => (
                  <li key={event}>
                    <label
                      className={cn(
                        'flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 transition',
                        readyToNotify
                          ? 'border-white/10 hover:bg-white/[0.06]'
                          : 'cursor-not-allowed border-white/6 opacity-50',
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={connection.notifyOn[event] !== false}
                        disabled={!readyToNotify}
                        onChange={() => toggleNotify(event)}
                        className="h-4 w-4 shrink-0 rounded border-white/30 bg-[#2a2928] accent-[#d97757]"
                      />
                      <span className="text-sm text-white/90">{EVENT_LABELS[event]}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-white/55">
                Activity log
              </p>
              {activity.length === 0 ? (
                <p className="rounded-xl border border-dashed border-white/18 px-4 py-6 text-center text-sm text-white/50">
                  No activity yet. After you connect, notifications and chat commands will appear here.
                </p>
              ) : (
                <ScrollArea className="max-h-[min(280px,40vh)] rounded-xl border border-white/12 bg-black/20">
                  <ul className="divide-y divide-white/10">
                    {activity.map((entry) => (
                      <li key={entry.id} className="px-3 py-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={cn(
                              'text-[0.65rem] font-semibold uppercase tracking-wide',
                              entry.ok ? 'text-emerald-400' : 'text-red-400',
                            )}
                          >
                            {entry.direction === 'inbound' ? 'From OpenClaw' : 'To OpenClaw'}
                          </span>
                          <time className="shrink-0 text-[0.65rem] text-white/45">
                            {new Date(entry.at).toLocaleString()}
                          </time>
                        </div>
                        <p className="mt-1 text-sm text-white/85">{entry.summary}</p>
                        {entry.error ? (
                          <p className="mt-1 text-xs text-red-300">{entry.error}</p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </ScrollArea>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
