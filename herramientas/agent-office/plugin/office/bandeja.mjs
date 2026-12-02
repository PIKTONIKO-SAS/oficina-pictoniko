#!/usr/bin/env node
// PICTONIKO: bandeja de la oficina 3D para las sesiones de Claude.
//   node bandeja.mjs ver                          novedades para AGENT_OFFICE_USER
//   node bandeja.mjs aplicada <id>                marca un «va»/cambios como hecho
//   node bandeja.mjs tomada <id>                  marca una solicitud como convertida en ficha
//   node bandeja.mjs adjuntos <solId> [carpeta]   baja los adjuntos de una solicitud (por defecto a <repo>/privado/adjuntos/<solId>/)
//   node bandeja.mjs subir <archivo> [--encargo "texto"]   sube un entregable privado (confidencial) a la oficina
import fs from 'node:fs';
import path from 'node:path';
import { REMOTE, TOKEN, OFFICE_USER, findServer } from './net.mjs';

const args = process.argv.slice(2);
const cmd = args[0];
const salir = (m, c = 1) => { (c ? console.error : console.log)(m); process.exit(c); };
const USO = 'Uso: node bandeja.mjs ver | aplicada <id> | tomada <id> | adjuntos <solId> [carpeta] | subir <archivo> [--encargo "texto"]';
const MAX = 25 * 1024 * 1024;

async function base() {
  if (REMOTE) return { url: REMOTE, headers: { 'x-office-token': TOKEN } };
  const srv = await findServer({ timeout: 800 });
  return srv ? { url: srv.base, headers: {} } : null;
}

// Separa --encargo "texto" del resto
const pos = [];
let encargo = '';
for (let i = 1; i < args.length; i++) {
  if (args[i] === '--encargo') encargo = args[++i] || '';
  else pos.push(args[i]);
}
const id = pos[0];

if (!['ver', 'aplicada', 'tomada', 'adjuntos', 'subir'].includes(cmd) || (cmd !== 'ver' && !id)) salir(USO);
if (cmd !== 'adjuntos' && !OFFICE_USER) salir('Falta AGENT_OFFICE_USER (quién eres). Está en .claude/settings.local.json.');
const b = await base();
if (!b) salir('La oficina 3D no está encendida; no se pudo consultar la bandeja.');

try {
  if (cmd === 'ver') {
    const r = await fetch(`${b.url}/bandeja/sesion?user=${encodeURIComponent(OFFICE_USER)}`, { headers: b.headers, signal: AbortSignal.timeout(5000) });
    if (!r.ok) salir(`El servidor respondió ${r.status}`);
    const t = (await r.text()).trim();
    salir(t || 'Sin novedades.', 0);
  } else if (cmd === 'adjuntos') {
    if (!/^[0-9a-f]{10}$/.test(id)) salir('El id de la solicitud no es válido (son 10 letras/números, p. ej. a1b2c3d4e5).');
    const rs = await fetch(`${b.url}/solicitudes`, { headers: b.headers, signal: AbortSignal.timeout(8000) });
    if (!rs.ok) salir(`El servidor respondió ${rs.status}`);
    const sol = ((await rs.json()).items || []).find((s) => s.id === id);
    if (!sol) salir(`No existe la solicitud ${id}.`);
    const lista = sol.adjuntos || [];
    if (!lista.length) salir(`La solicitud ${id} no tiene adjuntos.`, 0);
    const repo = process.env.AGENT_OFFICE_PROJECT || process.env.CLAUDE_PROJECT_DIR || process.cwd();
    const dest = path.resolve(pos[1] || path.join(repo, 'privado', 'adjuntos', id));
    fs.mkdirSync(dest, { recursive: true });
    for (const a of lista) {
      const r = await fetch(`${b.url}/adjunto?sol=${id}&id=${a.id}&descargar=1`, { headers: b.headers, signal: AbortSignal.timeout(60_000) });
      if (!r.ok) salir(`No se pudo bajar «${a.nombre}»: el servidor respondió ${r.status}`);
      const f = path.join(dest, path.basename(a.nombre));
      fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
      console.log(f);
    }
    process.exit(0);
  } else if (cmd === 'subir') {
    const f = path.resolve(id);
    let st;
    try { st = fs.statSync(f); } catch { salir(`No existe el archivo ${f}`); }
    if (!st.isFile()) salir(`${f} no es un archivo.`);
    if (st.size > MAX) salir('El archivo pesa más de 25 MB.');
    const q = new URLSearchParams({ nombre: path.basename(f), user: OFFICE_USER });
    if (encargo) q.set('encargo', encargo.slice(0, 200));
    const r = await fetch(`${b.url}/entregables-privados?${q}`, {
      method: 'POST', headers: { 'content-type': 'application/octet-stream', ...b.headers },
      body: fs.readFileSync(f), signal: AbortSignal.timeout(120_000),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) salir(`No se pudo subir: ${j.error || `el servidor respondió ${r.status}`}`);
    salir(`Subido como entregable privado: ${j.nombre}`, 0);
  } else {
    const r = await fetch(`${b.url}/bandeja/marcar`, {
      method: 'POST', headers: { 'content-type': 'application/json', ...b.headers },
      body: JSON.stringify({ tipo: cmd, id, user: OFFICE_USER }), signal: AbortSignal.timeout(5000),
    });
    if (r.status === 404) salir(`No existe el id ${id}.`);
    if (!r.ok) salir(`El servidor respondió ${r.status}`);
    salir(`Marcada como ${cmd}: ${id}`, 0);
  }
} catch (e) {
  salir(`No se pudo hablar con la oficina 3D: ${e.message}`);
}
