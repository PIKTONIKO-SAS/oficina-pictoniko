// PICTONIKO: lee tablero.md (solo lectura) y devuelve los encargos que esperan el «va».
// Prefiere la versión compartida (origin/main); si no se puede, usa el archivo local.
// Nunca hace pull ni checkout: solo `git fetch` de la rama y `git show`.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';

export const PERSONAS = ['Pic', 'Paola', 'Juan Fernando', 'Elkin'];
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// ID estable de un encargo del tablero: fecha + encargo (sin tildes, minúsculas, espacios colapsados).
const normId = (s) => norm(s).replace(/\s+/g, ' ').trim();
export const itemId = (fecha, encargo) => crypto.createHash('sha1').update(`${normId(fecha)}|${normId(encargo)}`).digest('hex').slice(0, 10);
const clean = (s) => String(s || '').replace(/`/g, '').replace(/\s+/g, ' ').trim();

export function detectarResponsables(celda) {
  const t = norm(celda);
  return PERSONAS.filter((p) => new RegExp(`(^|[^a-z])${norm(p)}([^a-z]|$)`).test(t));
}

const splitRow = (line) => {
  const s = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return s.split(/(?<!\\)\|/).map((c) => clean(c.replace(/\\\|/g, '|')));
};

// Lee las filas de una tabla markdown bajo el encabezado `## ...` que cumpla `reTitulo`.
// -> [{ get(nombreColumnaPrefijo) }] ; vacío si no hay sección.
function filasDeSeccion(md, reTitulo) {
  const lines = String(md || '').replace(/\r/g, '').split('\n');
  const start = lines.findIndex((l) => reTitulo.test(l));
  if (start < 0) return [];
  const filas = [];
  let cols = null;
  for (let i = start + 1; i < lines.length; i++) {
    const l = lines[i];
    if (/^##\s/.test(l)) break;
    if (!l.trim().startsWith('|')) continue;
    const cells = splitRow(l);
    if (cells.every((c) => /^:?-{2,}:?$/.test(c) || c === '')) continue; // separador
    if (!cols) { cols = cells.map(norm); continue; } // cabecera
    filas.push((name) => {
      const k = cols.findIndex((c) => c.startsWith(name));
      return k >= 0 ? cells[k] || '' : '';
    });
  }
  return filas;
}

// Función pura: texto de tablero.md -> lista de encargos en «Esperando tu «va»».
export function parsePendientes(md) {
  const items = [];
  for (const get of filasDeSeccion(md, /^##\s+Esperando tu\s+[«"“]?va[»"”]?/i)) {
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

// Función pura: texto de tablero.md -> lista de encargos de «En curso» (Fecha, Encargo, Empleado, Nota).
export function parseEnCurso(md) {
  const items = [];
  for (const get of filasDeSeccion(md, /^##\s+En curso\b/i)) {
    const encargo = get('encargo');
    if (!encargo) continue;
    const empleado = get('empleado');
    const nota = get('nota');
    items.push({ fecha: get('fecha'), encargo, empleado, nota, responsables: detectarResponsables(`${empleado} ${nota}`) });
  }
  return items;
}

export const run = (args, timeout, opts = {}) => new Promise((resolve, reject) => {
  execFile('git', args, { timeout, windowsHide: true, maxBuffer: 2_000_000, ...opts }, (e, out) => (e ? reject(e) : resolve(out)));
});

const TTL = 60_000;
let cache = null; // { t, data }
let lastFetch = 0;
let pending = null;

// git fetch de origin/main como mucho una vez por minuto (lo comparten pendientes y entregables)
let fetching = null;
export async function refrescar(project) {
  if (Date.now() - lastFetch > TTL) {
    lastFetch = Date.now();
    fetching = run(['-C', project, 'fetch', '--quiet', 'origin', 'main'], 8000).catch(() => {}).finally(() => { fetching = null; });
  }
  if (fetching) await fetching;
}

async function leer(project) {
  await refrescar(project);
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
        const data = {
          actualizado: new Date().toISOString(), fuente,
          items: parsePendientes(md).map((it) => ({ ...it, id: itemId(it.fecha, it.encargo), seccion: 'esperando' })),
          enCurso: parseEnCurso(md).map((it) => ({ ...it, id: itemId(it.fecha, it.encargo), seccion: 'en-curso' })),
        };
        cache = { t: Date.now(), data };
        return data;
      })
      .finally(() => { pending = null; });
  }
  return pending;
}

// ---------- Entregables (solo lectura, origin/main; si no hay git, el árbol local) ----------
export const CARPETAS = ['entregables', 'propuestas', 'informes'];
let cacheEnt = null;

function listarLocal(project) {
  const out = [];
  const walk = (rel) => {
    let ents = [];
    try { ents = fs.readdirSync(path.join(project, rel), { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      const r = `${rel}/${e.name}`;
      if (e.isDirectory()) walk(r);
      else if (e.isFile()) { try { out.push({ path: r, tam: fs.statSync(path.join(project, r)).size }); } catch {} }
    }
  };
  for (const c of CARPETAS) walk(c);
  return out;
}

export async function getEntregables(project) {
  if (cacheEnt && Date.now() - cacheEnt.t < TTL) return cacheEnt.data;
  await refrescar(project);
  let raw;
  try {
    const out = await run(['-C', project, 'ls-tree', '-r', '-l', '-z', 'origin/main', '--', ...CARPETAS], 8000, { maxBuffer: 20_000_000 });
    raw = out.split('\0').filter(Boolean).map((l) => {
      const m = /^\d+ blob [0-9a-f]+\s+(\d+|-)\t(.+)$/s.exec(l);
      return m ? { path: m[2], tam: m[1] === '-' ? 0 : Number(m[1]) } : null;
    }).filter(Boolean);
  } catch {
    raw = listarLocal(project);
  }
  const items = raw
    .filter((f) => path.posix.basename(f.path) !== '.gitkeep')
    .map((f) => ({
      path: f.path, carpeta: f.path.split('/')[0], nombre: path.posix.basename(f.path),
      ext: path.posix.extname(f.path).slice(1).toLowerCase(), tam: f.tam,
    }))
    .sort((a, b) => (a.path < b.path ? 1 : a.path > b.path ? -1 : 0));
  const data = { items };
  cacheEnt = { t: Date.now(), data };
  return data;
}
