#!/usr/bin/env node
// Claude Code har bir hodisada shu skriptni chaqiradi (stdin'da JSON).
// Hodisani ofis serveriga yuboradi. Hech qachon xato bilan chiqmaydi va
// ~1 soniyadan ortiq kutmaydi, shuning uchun Claude sekinlashmaydi.
import { post, trim } from './common.mjs';
import { severityOf, legacyLevel, maxSev } from './severity.mjs';
import { ensureServer } from './ctl.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { REMOTE, TOKEN, OFFICE_USER, findServer } from './net.mjs';

// PICTONIKO: novedades de la oficina 3D («va», cambios, solicitudes) para la sesión de Claude.
// Lo que se imprime en stdout de SessionStart / UserPromptSubmit lo añade Claude a su contexto.
// Nunca lanza ni imprime errores; usa como mucho lo que quede del presupuesto de 3 s del hook.
async function novedades(hook, sessionId, t0) {
  if (!OFFICE_USER) return '';
  const left = () => 2700 - (Date.now() - t0);
  let url = REMOTE, headers = { 'x-office-token': TOKEN };
  if (!REMOTE) {
    if (left() < 500) return '';
    const srv = await findServer({ timeout: 300 });
    if (!srv) return '';
    url = srv.base; headers = {};
  }
  const budget = Math.min(1200, left());
  if (budget < 300) return '';
  const dir = path.join(os.tmpdir(), 'agent-office');
  const file = path.join(dir, `vistos-${String(sessionId || 'x').replace(/[^\w.-]/g, '_').slice(0, 80)}.json`);
  let est = { desde: '', ids: [] };
  if (hook === 'UserPromptSubmit') {
    try { est = { ...est, ...JSON.parse(fs.readFileSync(file, 'utf8')) }; } catch {}
  }
  const q = new URLSearchParams({ user: OFFICE_USER });
  if (est.desde) q.set('desde', est.desde);
  const r = await fetch(`${url}/bandeja/sesion?${q}`, { headers, signal: AbortSignal.timeout(budget) });
  if (!r.ok) return '';
  const texto = (await r.text()).trim();
  const fecha = new Date(r.headers.get('date') || Date.now());
  const desde = (isNaN(fecha) ? new Date() : fecha).toISOString();
  const lineas = texto ? texto.split('\n') : [];
  const nuevas = lineas.slice(1).filter((l) => {
    const m = /\[(?:ap|sol):([0-9a-f]+)\]/.exec(l);
    return !(m && est.ids.includes(m[1]));
  });
  const ids = [...est.ids];
  for (const l of nuevas) { const m = /\[(?:ap|sol):([0-9a-f]+)\]/.exec(l); if (m) ids.push(m[1]); }
  try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file, JSON.stringify({ desde, ids: ids.slice(-200) })); } catch {}
  return nuevas.length ? [lineas[0], ...nuevas].join('\n') : '';
}

const slimInput = (input) => {
  if (!input || typeof input !== 'object') return undefined;
  const out = {};
  for (const k of ['file_path', 'command', 'pattern', 'url', 'query', 'description', 'subagent_type', 'path']) {
    if (input[k] !== undefined) out[k] = trim(input[k], 200);
  }
  if (input.prompt) out.prompt = trim(input.prompt, 160);
  return out;
};

// Bash natijasida xato bormi (PostToolUse — buyruq ishladi, lekin stderr'da xato bo'lishi mumkin)
const bashTrouble = (resp) => {
  if (!resp || typeof resp !== 'object') return undefined;
  const err = typeof resp.stderr === 'string' ? resp.stderr.trim() : '';
  return err ? trim(err.split('\n').slice(-3).join(' | '), 200) : undefined;
};

let raw = '';
let salida = '';
process.stdin.on('data', (c) => (raw += c));
process.stdin.on('end', async () => {
  const t0 = Date.now();
  try {
    const e = JSON.parse(raw);
    const hook = e.hook_event_name;

    if (hook === 'SessionStart' && process.env.AGENT_OFFICE_AUTOSTART !== '0' && !process.env.AGENT_OFFICE_REMOTE) {
      const dir = process.env.CLAUDE_PROJECT_DIR || e.cwd || process.cwd();
      await ensureServer(dir, 1500);
    }

    const ev = {
      hook,
      tool: e.tool_name,
      input: slimInput(e.tool_input),
      tool_use_id: e.tool_use_id,
      prompt: trim(e.prompt, 200),
      session_id: e.session_id,
      agent_id: e.agent_id,
      agent_type: e.agent_type,
      error: trim(e.error, 300),
      is_interrupt: e.is_interrupt,
      stderr: e.tool_name === 'Bash' ? bashTrouble(e.tool_response) : undefined,
      cwd: e.cwd,
      // a background sub-agent (Task/Agent tool) returns at once; it really ends later with SubagentStop
      async: hook === 'PostToolUse' && e.tool_response && typeof e.tool_response === 'object'
        && (e.tool_response.isAsync === true || e.tool_response.status === 'async_launched') ? true : undefined,
    };
    if (ev.stderr) {
      const s = severityOf(ev.stderr) ?? 'info';
      ev.stderr_severity = s;
      ev.stderr_level = legacyLevel(s);
    }
    if (hook === 'PostToolUseFailure') {
      // muvaffaqiyatsiz tool → o'rtacha; Bash buyrug'i non-zero exit → katta; xato matni yuqoriroq bo'lsa — o'sha
      const base = e.tool_name === 'Bash' && /^Exit code [1-9]/.test(String(e.error || '')) ? 'major' : 'moderate';
      const fromText = severityOf(String(e.error || '').split('\n').slice(1).join('\n')) ?? 'info';
      ev.severity = maxSev(base, fromText);
    }
    if (hook === 'StopFailure') ev.severity = 'major';
    await post(ev);
    if (hook === 'SessionStart' || hook === 'UserPromptSubmit') {
      try { salida = await novedades(hook, e.session_id, t0); } catch { salida = ''; }
    }
  } catch {} // ofis yopiq yoki kirish buzuq: Claude ishlayveradi
  if (salida) process.stdout.write(`${salida}\n`, () => process.exit(0));
  else process.exit(0);
});
