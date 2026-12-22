/**
 * Minimal Spot command API client for OpenClaw skills or shell scripts.
 *
 * Env: SPOT_BASE_URL (default http://localhost:8787), SPOT_OPENCLAW_SECRET (required)
 */

export async function spotCommand(command, args = {}) {
  const base = (process.env.SPOT_BASE_URL ?? 'http://localhost:8787').replace(/\/+$/, '');
  const secret = process.env.SPOT_OPENCLAW_SECRET?.trim();
  if (!secret) {
    throw new Error('SPOT_OPENCLAW_SECRET is not set');
  }

  const response = await fetch(`${base}/api/openclaw/command`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${secret}`,
    },
    body: JSON.stringify({ command, args }),
  });

  const body = await response.json();
  if (!response.ok || !body.ok) {
    throw new Error(body.error ?? `Spot command failed (${response.status})`);
  }
  return body;
}

export async function spotListProjects() {
  return spotCommand('list_projects');
}

export async function spotStatus(args = {}) {
  return spotCommand('status', args);
}

export async function spotCreateChat(args = {}) {
  return spotCommand('create_chat', args);
}

export async function spotOpenChat(args = {}) {
  return spotCommand('open_chat', args);
}

export async function spotRunStage(args = {}) {
  return spotCommand('run_stage', args);
}

export async function spotApproveOutput(args = {}) {
  return spotCommand('approve_output', args);
}

export async function spotDigest() {
  return spotCommand('digest');
}
