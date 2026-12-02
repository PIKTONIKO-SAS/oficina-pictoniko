#!/usr/bin/env node
// PICTONIKO: bandeja de la oficina 3D para las sesiones de Claude.
//   node bandeja.mjs ver              novedades para AGENT_OFFICE_USER
//   node bandeja.mjs aplicada <id>    marca un «va»/cambios como hecho
//   node bandeja.mjs tomada <id>      marca una solicitud como convertida en ficha
import { REMOTE, TOKEN, OFFICE_USER, findServer } from './net.mjs';

const [cmd, id] = process.argv.slice(2);
const salir = (m, c = 1) => { (c ? console.error : console.log)(m); process.exit(c); };

async function base() {
  if (REMOTE) return { url: REMOTE, headers: { 'x-office-token': TOKEN } };
  const srv = await findServer({ timeout: 800 });
  return srv ? { url: srv.base, headers: {} } : null;
}

if (!['ver', 'aplicada', 'tomada'].includes(cmd) || (cmd !== 'ver' && !id)) {
  salir('Uso: node bandeja.mjs ver | aplicada <id> | tomada <id>');
}
if (!OFFICE_USER) salir('Falta AGENT_OFFICE_USER (quién eres). Está en .claude/settings.local.json.');
const b = await base();
if (!b) salir('La oficina 3D no está encendida; no se pudo consultar la bandeja.');

try {
  if (cmd === 'ver') {
    const r = await fetch(`${b.url}/bandeja/sesion?user=${encodeURIComponent(OFFICE_USER)}`, { headers: b.headers, signal: AbortSignal.timeout(5000) });
    if (!r.ok) salir(`El servidor respondió ${r.status}`);
    const t = (await r.text()).trim();
    salir(t || 'Sin novedades.', 0);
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
