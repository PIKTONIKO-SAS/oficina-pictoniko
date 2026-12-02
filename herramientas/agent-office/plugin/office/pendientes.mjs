// PICTONIKO: lee tablero.md (solo lectura) y devuelve los encargos que esperan el «va».
// Prefiere la versión compartida (origin/main); si no se puede, usa el archivo local.
// Nunca hace pull ni checkout: solo `git fetch` de la rama y `git show`.
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';

export const PERSONAS = ['Pic', 'Paola', 'Juan Fernando', 'Elkin'];
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const clean = (s) => String(s || '').replace(/`/g, '').replace(/\s+/g, ' ').trim();

export function detectarResponsables(celda) {
  const t = norm(celda);
  return PERSONAS.filter((p) => new RegExp(`(^|[^a-z])${norm(p)}([^a-z]|$)`).test(t));
}

const splitRow = (line) => {
  const s = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return s.split(/(?<!\\)\|/).map((c) => clean(c.replace(/\\\|/g, '|')));
};

// Función pura: texto de tablero.md -> lista de encargos en «Esperando tu «va»».
export function parsePendientes(md) {
  const lines = String(md || '').replace(/\r/g, '').split('\n');
  const start = lines.findIndex((l) => /^##\s+Esperando tu\s+[«"“]?va[»"”]?/i.test(l));
  if (start < 0) return [];
  const items = [];
  let cols = null;
  for (let i = start + 1; i < lines.length; i++) {
    const l = lines[i];
    if (/^##\s/.test(l)) break;
    if (!l.trim().startsWith('|')) continue;
    const cells = splitRow(l);
    if (cells.every((c) => /^:?-{2,}:?$/.test(c) || c === '')) continue; // separador
    if (!cols) { cols = cells.map(norm); continue; } // cabecera
    const get = (name) => {
      const k = cols.findIndex((c) => c.startsWith(name));
      return k >= 0 ? cells[k] || '' : '';
    };
    const encargo = get('encargo');
    if (!encargo) continue;
    items.push({
      fecha: get('fecha'), encargo, pidio: get('pidio'),
      responsables: detectarResponsables(get('responsable')),
      empleado: get('empleado'), entregable: get('entregable'),
    });
  }
  return items;
}

const run = (args, timeout) => new Promise((resolve, reject) => {
  execFile('git', args, { timeout, windowsHide: true, maxBuffer: 2_000_000 }, (e, out) => (e ? reject(e) : resolve(out)));
});

const TTL = 60_000;
let cache = null; // { t, data }
let lastFetch = 0;
let pending = null;

async function leer(project) {
  if (Date.now() - lastFetch > TTL) {
    lastFetch = Date.now();
    try { await run(['-C', project, 'fetch', '--quiet', 'origin', 'main'], 8000); } catch { /* sin red: se usa lo que haya */ }
  }
  try {
    const md = await run(['-C', project, 'show', 'origin/main:tablero.md'], 8000);
    return { fuente: 'origin/main', md };
  } catch {
    return { fuente: 'local', md: fs.readFileSync(path.join(project, 'tablero.md'), 'utf8') };
  }
}

export async function getPendientes(project) {
  if (cache && Date.now() - cache.t < TTL) return cache.data;
  if (!pending) {
    pending = leer(project)
      .then(({ fuente, md }) => {
        const data = { actualizado: new Date().toISOString(), fuente, items: parsePendientes(md) };
        cache = { t: Date.now(), data };
        return data;
      })
      .finally(() => { pending = null; });
  }
  return pending;
}
