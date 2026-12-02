#!/usr/bin/env node
// Agent Office serveri:
//  - POST /event      hook'lar, run.mjs va kuzatuvchilardan hodisa qabul qiladi (bitta yoki massiv)
//  - GET  /events     brauzerga SSE oqimi
//  - GET  /           tayyor 3D ofis (ui/ papkasi)
//  - GET  /premium/    premium ofis (ui-premium/), /models/ — foydalanuvchining o'z kompyuterida qurilgan modellar
//  - GET  /health     holat
// Qo'shimcha: Docker konteynerlari va log fayllarini kuzatadi.
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { UI_DIR, PREMIUM_UI_DIR, MODELS_DIR, premiumReady, loadConfig, resolveAgent, makeClassifier } from './common.mjs';
import { settingsFrom } from './severity.mjs';
import { PORTS, probe, writeState, clearState } from './net.mjs';
import { startDocker } from './watch-docker.mjs';
import { startFiles } from './watch-files.mjs';
import { computeTeam, signature } from './team.mjs';
import { getPendientes } from './pendientes.mjs';

const project = process.env.AGENT_OFFICE_PROJECT || process.cwd();
const config = loadConfig(project); // o'zgarganda joyida yangilanadi
let team = computeTeam(project, config);
const sev = makeClassifier(config); // xatolik darajalari va takrorlanish
const clients = new Set();
const services = new Map(); // id -> oxirgi Service hodisasi
const recentLogs = []; // yangi ulangan brauzer uchun oxirgi loglar

function broadcast(ev) {
  if (ev.hook === 'Service') services.set(ev.id, ev);
  if (ev.hook === 'Log') { recentLogs.push(ev); if (recentLogs.length > 40) recentLogs.shift(); }
  const data = `data: ${JSON.stringify(ev)}\n\n`;
  for (const c of clients) c.write(data);
}

const status = { docker: 'off', logs: 0 };
let listening = { port: null, host: null, urls: [], tried: [] };
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.json': 'application/json', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.jpg': 'image/jpeg', '.gltf': 'model/gltf+json', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream',
};
// PICTONIKO: sin CORS abierto. La interfaz se sirve desde este mismo servidor y los hooks usan
// Node (no navegador), así que ninguna otra página web necesita leer /events ni escribir en /event.
const CORS = {};

function sendFile(res, file) {
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}

function serveStatic(req, res) {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  // the user's own converted models (premium); a missing file is a plain 404
  if (url.startsWith('/models/')) {
    const file = path.normalize(path.join(MODELS_DIR, url.slice('/models/'.length)));
    if (!file.startsWith(MODELS_DIR) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404).end(); return; }
    sendFile(res, file);
    return;
  }
  if (url === '/premium' || url.startsWith('/premium/')) {
    if (!premiumReady()) {
      res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' })
        .end('The premium office is not built yet. In Claude Code run: /agent-office:premium <folder of your Synty POLYGON Office pack>');
      return;
    }
    let file = path.normalize(path.join(PREMIUM_UI_DIR, url.slice('/premium'.length) || '/'));
    if (!file.startsWith(PREMIUM_UI_DIR)) { res.writeHead(403).end(); return; }
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(PREMIUM_UI_DIR, 'index.html');
    sendFile(res, file);
    return;
  }
  let file = path.normalize(path.join(UI_DIR, url === '/' ? 'index.html' : url));
  if (!file.startsWith(UI_DIR)) { res.writeHead(403).end(); return; }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(UI_DIR, 'index.html');
  if (!fs.existsSync(file)) {
    res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' })
      .end('UI is not built. Run: cd app && npm install && npm run build');
    return;
  }
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}

// ---------- PICTONIKO: oficina compartida por red privada (Tailscale) ----------
// Desde este mismo computador (loopback) todo funciona como siempre. Desde otro computador
// solo se entra con la clave compartida AGENT_OFFICE_TOKEN: en la cabecera x-office-token
// (hooks) o abriendo una vez http://<ip>:4777/?k=<clave> en el navegador (queda en una cookie).
const TOKEN = process.env.AGENT_OFFICE_TOKEN || '';
const isLoopback = (a = '') => a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
const safeEq = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};
const cookieOf = (req) => {
  const m = /(?:^|;\s*)office_k=([^;]+)/.exec(req.headers.cookie || '');
  return m ? decodeURIComponent(m[1]) : '';
};
// true = pasa; false = rechazado; 'done' = ya respondimos (redirección tras validar la clave)
function gate(req, res) {
  if (isLoopback(req.socket.remoteAddress)) return true;
  if (!TOKEN || TOKEN.length < 24) return false;
  const u = new URL(req.url, 'http://x');
  const q = u.searchParams.get('k');
  if (q && req.method === 'GET' && safeEq(q, TOKEN)) {
    res.writeHead(302, {
      'set-cookie': `office_k=${encodeURIComponent(TOKEN)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000`,
      location: u.pathname || '/',
    }).end();
    return 'done';
  }
  const h = req.headers['x-office-token'];
  if (h && safeEq(h, TOKEN)) return true;
  const c = cookieOf(req);
  return !!(c && safeEq(c, TOKEN));
}
const cleanUser = (u) => String(u || '').replace(/[^\p{L}\p{N} ._-]/gu, '').slice(0, 24);
// Cada persona del equipo tiene su personaje: su sesión principal camina como él/ella, no como el Jefe
const LEADS = { 'pic': 'manager', 'paola': 'paola', 'juan fernando': 'juan-fernando', 'elkin': 'elkin' };
const leadOf = (user) => LEADS[user.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')] || 'manager';
function tagUser(ev) {
  const user = cleanUser(ev.user);
  if (!user) return ev;
  const out = { ...ev, user, lead: leadOf(user) };
  if (out.prompt) out.prompt = `${user} · ${out.prompt}`;
  if (out.input && typeof out.input === 'object') {
    out.input = { ...out.input };
    if (out.input.description) out.input.description = `${user} · ${out.input.description}`;
    else if (out.input.prompt) out.input.prompt = `${user} · ${out.input.prompt}`;
  }
  return out;
}

function handler(req, res) {
  const g = gate(req, res);
  if (g === 'done') return;
  if (!g) { res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' }).end('Oficina PICTONIKO: acceso solo con la clave del equipo.'); return; }
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS).end(); return; }

  if (req.method === 'POST' && req.url === '/event') {
    // PICTONIKO: solo JSON y sin cabecera Origin (los hooks de Node no la envían; un navegador sí).
    if (!String(req.headers['content-type'] || '').includes('application/json') || req.headers.origin) {
      res.writeHead(403).end(); return;
    }
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 256_000) req.destroy(); });
    req.on('end', () => {
      try {
        const parsed = JSON.parse(body);
        for (const ev of Array.isArray(parsed) ? parsed : [parsed]) if (ev && ev.hook) broadcast(tagUser(ev));
        if (process.env.AGENT_OFFICE_DEBUG) console.log(body);
      } catch {}
      res.writeHead(204, CORS).end();
    });
    return;
  }

  // PICTONIKO: si la petición viene de otra web (Origin distinto a este servidor), se rechaza.
  const origin = req.headers.origin;
  if (origin && origin !== `http://${req.headers.host}` && !/^http:\/\/(127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(origin)) { res.writeHead(403).end(); return; }

  if (req.url === '/events') {
    res.writeHead(200, { ...CORS, 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
    res.write(`data: ${JSON.stringify({ hook: 'Snapshot', services: [...services.values()], logs: recentLogs, project: path.basename(project), team, severity: settingsFrom(config) })}\n\n`);
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }

  if (req.url === '/team') {
    res.writeHead(200, { ...CORS, 'content-type': 'application/json' }).end(JSON.stringify({ team, project: path.basename(project), severity: settingsFrom(config) }));
    return;
  }

  // PICTONIKO: encargos que esperan el «va» (solo lectura, desde tablero.md)
  if (req.method === 'GET' && new URL(req.url, 'http://x').pathname === '/pendientes') {
    getPendientes(project)
      .then((d) => res.writeHead(200, { ...CORS, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }).end(JSON.stringify(d)))
      .catch(() => res.writeHead(500, { ...CORS, 'content-type': 'application/json' }).end(JSON.stringify({ error: 'no se pudo leer tablero.md' })));
    return;
  }

  if (req.url === '/health') {
    res.writeHead(200, { ...CORS, 'content-type': 'application/json' }).end(JSON.stringify({
      name: 'agent-office', ok: true, pid: process.pid, project, clients: clients.size, docker: status.docker, logs: status.logs,
      config: config.file, services: services.size, port: listening.port, urls: listening.urls, tried: listening.tried,
      premium: premiumReady(),
    }));
    return;
  }

  if (req.method === 'GET') { serveStatic(req, res); return; }
  res.writeHead(404, CORS).end();
}

// ---------- Port va manzil tanlash ----------
// 127.0.0.1 da tinglaymiz (faqat shu kompyuterdan kirish mumkin). Port band (EADDRINUSE)
// yoki Windows tomonidan zaxiraga olingan (EACCES) bo'lsa — keyingi portga o'tamiz.
// IPv4 ishlamasa — IPv6 [::1]. Hech biri bo'lmasa — tizim bergan bo'sh port.
function tryListen(port, host) {
  return new Promise((resolve) => {
    const srv = http.createServer(handler);
    const onErr = (e) => resolve({ ok: false, code: e.code, message: e.message });
    srv.once('error', onErr);
    srv.listen(port, host, () => { srv.off('error', onErr); resolve({ ok: true, srv, port: srv.address().port }); });
  });
}

async function listen() {
  const tried = [];
  for (const port of [...PORTS, 0]) {
    for (const host of ['127.0.0.1', '::1']) {
      const r = await tryListen(port, host);
      if (r.ok) return { ...r, host, tried };
      tried.push(`${host}:${port} ${r.code}`);
      if (r.code === 'EADDRINUSE') {
        // shu portda allaqachon Agent Office ishlayaptimi?
        const other = await probe(`http://${host.includes(':') ? `[${host}]` : host}:${port}`);
        if (other) return { already: other, tried };
        break; // keyingi port
      }
      if (r.code === 'EACCES') break; // zaxiraga olingan port (Windows Hyper-V/WSL) — keyingi port
      // EADDRNOTAVAIL / EAFNOSUPPORT va boshqalar: shu portda boshqa host'ni sinaymiz
    }
  }
  return { failed: true, tried };
}

const result = await listen();
if (result.already) {
  console.log(`Agent Office already running at ${result.already.base} (pid ${result.already.pid}). Exiting.`);
  process.exit(0);
}
if (result.failed) {
  console.error(`Agent Office could not listen on any port:\n  ${result.tried.join('\n  ')}`);
  process.exit(1);
}
const { port, host } = result;
const hostUrl = host.includes(':') ? `[${host}]` : host;
listening = {
  port, host, tried: result.tried,
  urls: [`http://${hostUrl}:${port}`, `http://localhost:${port}`],
};
// IPv4 bilan birga IPv6 loopback'da ham tinglaymiz (localhost ::1 ga ketsa ham ochilsin)
if (host === '127.0.0.1') {
  const v6 = await tryListen(port, '::1');
  if (v6.ok) listening.urls.push(`http://[::1]:${port}`);
}
// PICTONIKO: además, escuchar en la IP privada de Tailscale (solo con clave larga)
const BIND = process.env.AGENT_OFFICE_BIND;
if (BIND && TOKEN.length >= 24) {
  const shared = await tryListen(port, BIND);
  if (shared.ok) console.log(`Oficina compartida en http://${BIND}:${port} (solo con la clave del equipo)`);
  else console.error(`No se pudo abrir la oficina compartida en ${BIND}:${port}: ${shared.code}`);
} else if (BIND) {
  console.error('AGENT_OFFICE_BIND ignorado: falta AGENT_OFFICE_TOKEN de 24+ caracteres.');
}
writeState({ pid: process.pid, port, host, urls: listening.urls, project, startedAt: new Date().toISOString() });
if (result.tried.length) console.log(`Skipped: ${result.tried.join(', ')}`);
console.log(`Agent Office: ${listening.urls[0]}  (also ${listening.urls.slice(1).join(', ')})  project: ${project}`);
{
  const resolve = (name) => resolveAgent(name, config, team);
  if (config.docker !== false) startDocker(config, broadcast, status, resolve, sev);
  startFiles(config, project, broadcast, status, resolve, sev);
}

setInterval(() => { for (const c of clients) c.write(': ping\n\n'); }, 15_000);

// .agent-office.json yoki .claude/agents o'zgarsa — jamoani qayta o'qib, ofisga yuboramiz (bino o'sadi)
let sig = signature(project);
setInterval(() => {
  const now = signature(project);
  if (now === sig) return;
  sig = now;
  Object.assign(config, loadConfig(project));
  sev.reload(config);
  broadcast({ hook: 'Settings', severity: settingsFrom(config) });
  const next = computeTeam(project, config);
  if (JSON.stringify(next) !== JSON.stringify(team)) {
    team = next;
    broadcast({ hook: 'Team', team });
    console.log(`Team changed: ${team.map((r) => r.id).join(', ')}`);
  }
}, 2000);
const bye = () => { clearState(process.pid); process.exit(0); };
process.on('SIGTERM', bye);
process.on('SIGINT', bye);
