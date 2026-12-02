// PICTONIKO: lógica de la «bandeja» de la oficina 3D (va, solicitudes, avisos, claves personales).
// Sin dependencias. Todo el estado vive en la carpeta de datos (nunca en git).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { PERSONAS, detectarResponsables } from './pendientes.mjs';

export { PERSONAS };
export const AREAS = ['Comercial', 'Contenido propio', 'Estudio', 'White label', 'Laboratorio', 'Negocio'];
export const RESP_AREA = {
  'Comercial': ['Pic'], 'Contenido propio': ['Pic'], 'Estudio': ['Paola'],
  'White label': ['Paola', 'Pic'], 'Laboratorio': ['Juan Fernando'], 'Negocio': ['Elkin', 'Pic'],
};
export const BANDEJA_CLI = 'node herramientas/agent-office/plugin/office/bandeja.mjs';

const MAX_AVISOS = 300;
const DIAS_SESION = 60;
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export const nid = () => crypto.randomBytes(5).toString('hex');
const sinTildes = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
const una = (s, n = 300) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

// "paola", "Juan  Fernando" -> nombre canónico o null
export const personaDe = (n) => PERSONAS.find((p) => sinTildes(p) === sinTildes(n)) || null;
// «Pidió» del tablero -> personas (Nicolás = Pic)
export const pidioDe = (t) => unicos([...detectarResponsables(t), ...(/(^|[^a-z])nicolas([^a-z]|$)/.test(sinTildes(t)) ? ['Pic'] : [])]);
const unicos = (a) => [...new Set(a)];
const conPic = (a) => unicos([...a, 'Pic']);

// ---------- Carpeta de datos ----------
export function dataDir(project) {
  return process.env.AGENT_OFFICE_DATA || path.join(project || process.cwd(), 'privado', 'oficina-3d');
}
export function leerJson(file, def) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return def; }
}
export function escribirJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
}

// ---------- Claves personales ----------
const ALFABETO = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // sin 0 O 1 I L
export function generarClave() {
  let s = '';
  for (let i = 0; i < 16; i++) s += ALFABETO[crypto.randomInt(ALFABETO.length)];
  return s.match(/.{4}/g).join('-');
}
const normClave = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export function hashClave(clave) {
  const salt = crypto.randomBytes(16).toString('hex');
  return { salt, hash: crypto.scryptSync(normClave(clave), salt, 32).toString('hex') };
}
export function verificarClave(clave, reg) {
  if (!reg || !reg.salt || !reg.hash) return false;
  const h = crypto.scryptSync(normClave(clave), reg.salt, 32);
  const esp = Buffer.from(reg.hash, 'hex');
  return esp.length === h.length && crypto.timingSafeEqual(h, esp);
}

// ---------- Permisos ----------
export const puedeAprobar = (persona, item) => !!persona && (persona === 'Pic' || (item.responsables || []).includes(persona));
export function mensajePermiso(item) {
  const r = (item.responsables || []).filter((p) => p !== 'Pic');
  return r.length ? `Solo pueden dar el va: ${r.join(', ')} o Pic` : 'Solo puede dar el va: Pic';
}

// «Reabrir» (el entregable rehecho vuelve a esperar el va): responsables, Pic o quien pidió los cambios.
export const puedeReabrir = (persona, item, aprobaciones = []) =>
  puedeAprobar(persona, item) || aprobaciones.some((a) => a.decision === 'cambios' && a.por === persona);

// Busca un pendiente por id exacto o por fragmento del encargo (sin tildes ni mayúsculas).
// -> {item} | {ninguno:true} | {candidatos:[items]} | {vacio:true}
export function buscarItem(items, q) {
  const t = sinTildes(q);
  if (!t) return { vacio: true };
  const porId = items.find((i) => i.id === String(q).trim());
  if (porId) return { item: porId };
  const c = items.filter((i) => sinTildes(i.encargo).includes(t));
  if (c.length === 1) return { item: c[0] };
  return c.length ? { candidatos: c } : { ninguno: true };
}

// ---------- Tipos permitidos, nombres y validación de ruta de /archivo ----------
export const MAX_ARCHIVO = 25 * 1024 * 1024;
const IMG = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };
// Se sirven siempre como descarga (attachment) con su mime real
const DESCARGA = {
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  zip: 'application/zip',
};
// Extensiones permitidas para adjuntos y entregables privados
export const TIPOS_PERMITIDOS = ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'csv', 'txt', 'md', 'zip'];
const extDe = (n) => path.posix.extname(String(n)).slice(1).toLowerCase();

// Nombre de archivo seguro: sin rutas, solo letras/números/espacio . _ - ( ), máx 120, extensión de la lista.
// Devuelve {nombre, ext} o {error}.
export function sanearNombre(raw) {
  if (typeof raw !== 'string' || !raw.trim() || raw.length > 1000) return { error: 'Nombre de archivo inválido' };
  let n = raw.normalize('NFC').replace(/\0/g, '').split(/[\\/]/).pop();
  n = n.replace(/[^\p{L}\p{N} ._()-]/gu, '_').replace(/ +/g, ' ').trim().replace(/^[.\s]+/, '');
  const ext = extDe(n);
  if (!ext || !TIPOS_PERMITIDOS.includes(ext)) return { error: `Tipo de archivo no permitido. Opciones: ${TIPOS_PERMITIDOS.join(', ')}`, tipo: true };
  let base = n.slice(0, n.length - ext.length - 1).replace(/[.\s]+$/, '');
  if (!base) base = 'archivo';
  if (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(base)) base = `_${base}`;
  base = base.slice(0, 120 - ext.length - 1).replace(/[.\s]+$/, '') || 'archivo';
  return { nombre: `${base}.${ext}`, ext };
}

export const CARPETAS_ARCHIVO = ['entregables', 'propuestas', 'informes'];
export const CARPETA_PRIVADA = 'privado';
const NOMBRE_OK = /^[\p{L}\p{N}_()-][\p{L}\p{N} ._()-]*$/u;
export function validarRuta(p) {
  if (typeof p !== 'string' || !p || p.length > 300) return null;
  if (/[\:%\0-\x1f]/.test(p)) return null;
  if (p.startsWith('/') || p.endsWith('/')) return null;
  const segs = p.split('/');
  if (segs.some((s) => s === '' || s === '.' || s === '..')) return null;
  if (path.posix.normalize(p) !== p) return null;
  // Entregables privados: solo privado/<nombre> (sin subcarpetas) con tipo y nombre válidos
  if (segs[0] === CARPETA_PRIVADA) {
    if (segs.length !== 2 || !NOMBRE_OK.test(segs[1]) || !TIPOS_PERMITIDOS.includes(extDe(segs[1]))) return null;
    return p;
  }
  if (!CARPETAS_ARCHIVO.includes(segs[0]) || segs.length < 2) return null;
  return p;
}
// -> {tipo, pdf, adjunto}: pdf = inline sin CSP; adjunto = se sirve siempre como descarga
export function tipoArchivo(ruta) {
  const ext = extDe(ruta);
  if (ext === 'pdf') return { tipo: 'application/pdf', pdf: true, adjunto: false };
  if (IMG[ext]) return { tipo: IMG[ext], pdf: false, adjunto: false };
  if (DESCARGA[ext]) return { tipo: DESCARGA[ext], pdf: false, adjunto: true };
  return { tipo: 'text/plain; charset=utf-8', pdf: false, adjunto: false };
}

// ---------- Solicitudes ----------
export function validarSolicitud(b) {
  if (!b || typeof b !== 'object') return { error: 'Cuerpo inválido' };
  const encargo = typeof b.encargo === 'string' ? b.encargo.trim() : '';
  if (encargo.length < 5 || encargo.length > 500) return { error: 'El encargo debe tener entre 5 y 500 caracteres' };
  if (!AREAS.includes(b.area)) return { error: `Área inválida. Opciones: ${AREAS.join(', ')}` };
  const opt = (v, max, nombre) => {
    if (v == null || v === '') return '';
    if (typeof v !== 'string' || v.trim().length > max) throw new Error(`${nombre} demasiado largo (máx ${max})`);
    return v.trim();
  };
  try {
    return { ok: { encargo, area: b.area, paraCuando: opt(b.paraCuando, 40, 'paraCuando'), material: opt(b.material, 2000, 'material') } };
  } catch (e) { return { error: e.message }; }
}

export function fechaCorta(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return String(iso);
  const f = new Intl.DateTimeFormat('es', { timeZone: 'America/Bogota', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d);
  const g = (t) => f.find((x) => x.type === t)?.value;
  return `${g('day')} ${MESES[Number(g('month')) - 1]} ${g('hour')}:${g('minute')}`;
}

// ---------- Almacén ----------
export class Bandeja {
  constructor(dir, { onAviso = () => {}, onCambio = () => {} } = {}) {
    this.dir = dir;
    this.onAviso = onAviso;
    this.onCambio = onCambio;
    this.fClaves = path.join(dir, 'claves.json');
    this.fSesiones = path.join(dir, 'sesiones.json');
    this.fBandeja = path.join(dir, 'bandeja.json');
    const b = leerJson(this.fBandeja, {});
    this.b = {
      aprobaciones: b.aprobaciones || [], solicitudes: b.solicitudes || [], avisos: b.avisos || [],
      vistos: b.vistos || {}, conocidos: b.conocidos || [], sembrado: !!b.sembrado,
      adjuntosTmp: b.adjuntosTmp || {}, entregablesPrivados: b.entregablesPrivados || [],
    };
    this.dirAdjuntos = path.join(dir, 'adjuntos');
    this.dirEntregables = path.join(dir, 'entregables');
    this.sesiones = leerJson(this.fSesiones, {});
    this.podarSesiones(true);
    this.limpiarTmp();
    this.fallos = new Map(); // ip|persona -> [timestamps]
    this.recientes = new Map(); // user|texto -> ms (pedido-chat)
  }

  guardar() { escribirJson(this.fBandeja, this.b); }
  claves() { return leerJson(this.fClaves, {}); }

  // --- sesiones personales ---
  podarSesiones(forzar = false) {
    const lim = Date.now() - DIAS_SESION * 86_400_000;
    let cambio = false;
    for (const [t, s] of Object.entries(this.sesiones)) {
      if (!s || !(Date.parse(s.creada) > lim)) { delete this.sesiones[t]; cambio = true; }
    }
    if (cambio || forzar) { try { escribirJson(this.fSesiones, this.sesiones); } catch {} }
  }
  // Devuelve {persona, token} o {error, status}
  login(persona, clave, ip) {
    const p = personaDe(persona);
    const k = `${ip}|${p || sinTildes(persona)}`;
    const ahora = Date.now();
    const f = (this.fallos.get(k) || []).filter((t) => ahora - t < 600_000);
    if (f.length >= 5) { this.fallos.set(k, f); return { status: 429, error: 'Demasiados intentos. Espera 10 minutos.' }; }
    const reg = p ? this.claves()[p] : null;
    const ok = typeof clave === 'string' && clave.length <= 100 && verificarClave(clave, reg || { salt: 'x', hash: '00' });
    if (!p || !reg || !ok) { f.push(ahora); this.fallos.set(k, f); return { status: 401, error: 'Clave incorrecta' }; }
    this.fallos.delete(k);
    this.podarSesiones();
    const token = crypto.randomBytes(32).toString('hex');
    this.sesiones[token] = { persona: p, creada: new Date().toISOString() };
    escribirJson(this.fSesiones, this.sesiones);
    return { persona: p, token };
  }
  personaDeSesion(token) {
    const s = token && this.sesiones[token];
    if (!s) return null;
    if (!(Date.parse(s.creada) > Date.now() - DIAS_SESION * 86_400_000)) { this.podarSesiones(); return null; }
    return s.persona;
  }
  cerrarSesion(token) {
    if (token && this.sesiones[token]) { delete this.sesiones[token]; escribirJson(this.fSesiones, this.sesiones); }
  }

  // --- avisos ---
  avisar(tipo, texto, por, para, ref) {
    const a = { id: nid(), tipo, texto, por, para: unicos(para), en: new Date().toISOString() };
    if (ref) a.ref = ref;
    this.b.avisos.push(a);
    if (this.b.avisos.length > MAX_AVISOS) this.b.avisos.splice(0, this.b.avisos.length - MAX_AVISOS);
    this.guardar();
    this.onAviso(a);
    return a;
  }
  paraPersona(a, persona) { return a.para.includes(persona) || (persona === 'Pic' && a.por !== 'Pic'); }
  listaAvisos(persona) {
    const items = this.b.avisos.slice(-100).reverse();
    let noLeidos = 0;
    if (persona) {
      const v = this.b.vistos[persona];
      const idx = v ? this.b.avisos.findIndex((a) => a.id === v) : -1;
      noLeidos = this.b.avisos.slice(idx + 1).filter((a) => this.paraPersona(a, persona)).length;
    }
    return { items, noLeidos };
  }
  marcarLeidos(persona) {
    const last = this.b.avisos[this.b.avisos.length - 1];
    this.b.vistos[persona] = last ? last.id : null;
    this.guardar();
    this.onCambio();
  }

  // --- pendientes enriquecidos ---
  aprobacionesDe(id) { return this.b.aprobaciones.filter((a) => a.itemId === id); }
  // Estado por la última decisión: va -> va, cambios -> cambios, reabrir -> pendiente.
  enriquecer(item, persona) {
    if (item.seccion === 'en-curso') return { ...item, aprobaciones: [], estado: 'en-curso', puedoAprobar: false, vaPic: false };
    const ap = this.aprobacionesDe(item.id).map((a) => ({ por: a.por, decision: a.decision, comentario: a.comentario || '', en: a.en, ...(a.origen ? { origen: a.origen } : {}) }));
    const ult = ap.length ? ap[ap.length - 1].decision : 'pendiente';
    // ¿Pic ya dio su va en la ronda actual (desde el último reabrir/cambios)?
    let vaPic = false;
    for (let i = ap.length - 1; i >= 0 && !['reabrir', 'cambios'].includes(ap[i].decision); i--) if (ap[i].decision === 'va' && ap[i].por === 'Pic') vaPic = true;
    return {
      ...item, aprobaciones: ap, estado: ult === 'reabrir' ? 'pendiente' : ult, vaPic,
      puedoAprobar: puedeAprobar(persona, item),
    };
  }
  // opts: {origen:'chat', aplicada:true} cuando la decisión sale de una sesión que ya la está ejecutando.
  registrarVa(persona, item, decision, comentario, opts = {}) {
    const reg = {
      id: nid(), itemId: item.id, encargo: item.encargo, decision, comentario: comentario || '', por: persona,
      en: new Date().toISOString(), aplicada: !!opts.aplicada,
      responsables: item.responsables || [], pidio: pidioDe(item.pidio),
    };
    if (opts.origen) reg.origen = opts.origen;
    this.b.aprobaciones.push(reg);
    if (this.b.aprobaciones.length > 2000) this.b.aprobaciones.splice(0, this.b.aprobaciones.length - 2000);
    const resumen = una(item.encargo, 120);
    const desde = opts.origen === 'chat' ? ' (desde el chat)' : '';
    const texto = decision === 'va' ? `${persona} dio el va a «${resumen}»${desde}`
      : decision === 'reabrir' ? `${persona} volvió a poner «${resumen}» esperando el va${desde}`
        : `${persona} pidió cambios en «${resumen}»${desde}`;
    const para = conPic([...reg.pidio, ...reg.responsables]).filter((p) => p !== persona);
    this.avisar(decision === 'reabrir' ? 'reabierto' : decision, texto, persona, para, { itemId: item.id, aprobacionId: reg.id });
    this.onCambio();
    return reg;
  }

  // --- solicitudes ---
  // ids = adjuntos tmp ya validados con validarAdjuntos(); se mueven a adjuntos/<solId>/
  registrarSolicitud(persona, v, ids = []) {
    const responsables = RESP_AREA[v.area];
    const sol = { id: nid(), ...v, responsables, por: persona, en: new Date().toISOString(), estado: 'nueva', adjuntos: [] };
    if (ids.length) sol.adjuntos = this.moverAdjuntos(sol.id, ids);
    this.b.solicitudes.push(sol);
    if (this.b.solicitudes.length > 1000) this.b.solicitudes.splice(0, this.b.solicitudes.length - 1000);
    const n = sol.adjuntos.length;
    const conAdj = n ? ` (${n} adjunto${n === 1 ? '' : 's'})` : '';
    this.avisar('solicitud', `${persona} pidió (${sol.area})${conAdj}: «${una(sol.encargo, 120)}»`, persona, conPic(responsables), { solicitudId: sol.id });
    this.onCambio();
    return sol;
  }
  // --- adjuntos ---
  limpiarTmp() {
    const lim = Date.now() - 86_400_000;
    let cambio = false;
    for (const [id, a] of Object.entries(this.b.adjuntosTmp)) {
      if (!a || !(Date.parse(a.en) > lim)) {
        try { fs.rmSync(path.join(this.dirAdjuntos, '_tmp', `${id}__${a?.nombre || ''}`), { force: true }); } catch {}
        delete this.b.adjuntosTmp[id]; cambio = true;
      }
    }
    try { // huérfanos (subidas que no llegaron a registrarse)
      const t = path.join(this.dirAdjuntos, '_tmp');
      for (const f of fs.readdirSync(t)) {
        const fp = path.join(t, f);
        if (fs.statSync(fp).mtimeMs < lim) fs.rmSync(fp, { force: true });
      }
    } catch {}
    if (cambio) { try { this.guardar(); } catch {} }
  }
  // Guarda un adjunto temporal subido por `persona`. Devuelve {id, nombre, tam, ext}
  subirTmp(persona, nombreSaneado, ext, buf) {
    this.limpiarTmp();
    const id = nid();
    const t = path.join(this.dirAdjuntos, '_tmp');
    fs.mkdirSync(t, { recursive: true });
    const f = path.join(t, `${id}__${nombreSaneado}`);
    fs.writeFileSync(`${f}.part`, buf);
    fs.renameSync(`${f}.part`, f);
    this.b.adjuntosTmp[id] = { nombre: nombreSaneado, tam: buf.length, ext, por: persona, en: new Date().toISOString() };
    this.guardar();
    return { id, nombre: nombreSaneado, tam: buf.length, ext };
  }
  // -> {error} o {ok: ids únicos}. Solo ids tmp subidos por la misma persona.
  validarAdjuntos(persona, ids) {
    if (ids == null) return { ok: [] };
    if (!Array.isArray(ids) || ids.length > 10) return { error: 'Máximo 10 adjuntos' };
    const unicosIds = unicos(ids);
    for (const id of unicosIds) {
      const a = typeof id === 'string' && Object.hasOwn(this.b.adjuntosTmp, id) ? this.b.adjuntosTmp[id] : null;
      if (!a || a.por !== persona) return { error: 'Adjunto no válido o ya usado. Súbelo de nuevo.' };
      if (!fs.existsSync(path.join(this.dirAdjuntos, '_tmp', `${id}__${a.nombre}`))) return { error: 'Adjunto no válido o ya usado. Súbelo de nuevo.' };
    }
    return { ok: unicosIds };
  }
  moverAdjuntos(solId, ids) {
    const dest = path.join(this.dirAdjuntos, solId);
    fs.mkdirSync(dest, { recursive: true });
    const out = [];
    for (const id of ids) {
      const a = this.b.adjuntosTmp[id];
      let nombre = a.nombre;
      for (let n = 2; out.some((x) => x.nombre === nombre); n++) nombre = a.nombre.replace(/(\.[^.]+)$/, ` (${n})$1`);
      fs.renameSync(path.join(this.dirAdjuntos, '_tmp', `${id}__${a.nombre}`), path.join(dest, `${id}__${nombre}`));
      delete this.b.adjuntosTmp[id];
      out.push({ id, nombre, tam: a.tam, ext: a.ext });
    }
    return out;
  }
  // -> {file, nombre, ext, tam} o null
  buscarAdjunto(solId, adjId) {
    const s = this.b.solicitudes.find((x) => x.id === solId);
    const a = s && (s.adjuntos || []).find((x) => x.id === adjId);
    if (!a) return null;
    try {
      const raiz = fs.realpathSync(path.join(this.dirAdjuntos, solId));
      const real = fs.realpathSync(path.join(raiz, `${a.id}__${a.nombre}`));
      if (!real.startsWith(raiz + path.sep) || !fs.statSync(real).isFile()) return null;
      return { file: real, nombre: a.nombre, ext: a.ext, tam: a.tam };
    } catch { return null; }
  }

  // --- entregables privados (confidenciales; viven en <data>/entregables, nunca en git) ---
  subirPrivado(user, nombreSaneado, encargo, buf) {
    fs.mkdirSync(this.dirEntregables, { recursive: true });
    const fecha = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const base = /^\d{4}-\d{2}-\d{2}-/.test(nombreSaneado) ? nombreSaneado : `${fecha}-${nombreSaneado}`;
    const m = /^(.*?)(\.[^.]+)$/.exec(base);
    let nombre = base;
    for (let n = 2; ; n++) {
      try { fs.writeFileSync(path.join(this.dirEntregables, nombre), buf, { flag: 'wx' }); break; } catch (e) {
        if (e.code !== 'EEXIST' || n > 200) throw e;
        nombre = `${m[1]} (${n})${m[2]}`;
      }
    }
    const reg = { nombre, tam: buf.length, ext: extDe(nombre), subidoPor: user, encargo: una(encargo, 200), en: new Date().toISOString() };
    this.b.entregablesPrivados.push(reg);
    if (this.b.entregablesPrivados.length > 2000) this.b.entregablesPrivados.splice(0, this.b.entregablesPrivados.length - 2000);
    const texto = `${user} subió el entregable privado ${nombre}${reg.encargo ? ` (${reg.encargo})` : ''}`;
    this.avisar('entregable', texto, user, PERSONAS.filter((p) => p !== user), { entregablePrivado: nombre });
    this.onCambio();
    return reg;
  }
  listaPrivados() {
    return [...this.b.entregablesPrivados].reverse().map((r) => ({
      path: `${CARPETA_PRIVADA}/${r.nombre}`, carpeta: CARPETA_PRIVADA, nombre: r.nombre, ext: r.ext, tam: r.tam,
      fuente: 'privado', subidoPor: r.subidoPor, encargo: r.encargo, en: r.en,
    }));
  }
  // privado/<nombre> -> ruta real dentro de <data>/entregables o null
  buscarPrivado(nombre) {
    try {
      const raiz = fs.realpathSync(this.dirEntregables);
      const real = fs.realpathSync(path.join(raiz, nombre));
      if (!real.startsWith(raiz + path.sep) || !fs.statSync(real).isFile()) return null;
      return real;
    } catch { return null; }
  }

  listaSolicitudes() { return this.b.solicitudes.slice(-100).reverse(); }

  // --- detectar nuevos pendientes (el primer pase solo siembra) ---
  detectarNuevos(items) {
    const ids = items.map((i) => i.id);
    if (!this.b.sembrado) {
      this.b.sembrado = true;
      this.b.conocidos = unicos([...this.b.conocidos, ...ids]);
      this.guardar();
      return 0;
    }
    const nuevos = items.filter((i) => !this.b.conocidos.includes(i.id));
    if (!nuevos.length) return 0;
    this.b.conocidos = [...this.b.conocidos, ...nuevos.map((i) => i.id)].slice(-2000);
    for (const it of nuevos) {
      this.avisar('nuevo-pendiente', `Nuevo en «Esperando tu va»: «${una(it.encargo, 120)}»`, 'Oficina', conPic(it.responsables || []), { itemId: it.id });
    }
    this.guardar();
    this.onCambio();
    return nuevos.length;
  }

  // --- «le pidió a la oficina» (eventos UserPromptSubmit de otras personas) ---
  pedidoChat(user, prompt) {
    const p = personaDe(user) || una(user, 24);
    if (!p || p === 'Pic') return null;
    const t = una(prompt, 160);
    // mensajes automáticos de la app (no los escribió la persona): no son pedidos
    if (!t || /^</.test(t)) return null;
    const texto = `${p} le pidió a la oficina: ${t}`;
    const k = `${p}|${texto}`;
    const ahora = Date.now();
    for (const [kk, ms] of this.recientes) if (ahora - ms > 120_000) this.recientes.delete(kk);
    if (this.recientes.has(k)) return null;
    this.recientes.set(k, ahora);
    return this.avisar('pedido-chat', texto, p, ['Pic']);
  }

  // --- para las sesiones de Claude ---
  textoSesion(user, desde) {
    const persona = personaDe(user);
    if (!persona) return '';
    const lineas = [];
    const es = (arr, p) => persona === 'Pic' || (arr || []).includes(persona);
    for (const a of this.b.aprobaciones) {
      if (a.aplicada || a.decision === 'reabrir' || !(es(a.responsables) || (a.pidio || []).includes(persona))) continue;
      const enc = una(a.encargo, 160);
      if (a.decision === 'va') {
        lineas.push(`VA dado por ${a.por} (${fechaCorta(a.en)}) a «${enc}» [ap:${a.id}]. Haz lo que esperaba este va, mueve la fila del tablero a Hecho (o al siguiente paso), sube los cambios y marca: ${BANDEJA_CLI} aplicada ${a.id}`);
      } else {
        lineas.push(`${a.por} pidió CAMBIOS en «${enc}» (${fechaCorta(a.en)}): «${una(a.comentario, 400)}» [ap:${a.id}] Rehaz el entregable, vuelve a ponerlo en Esperando tu va y marca: ${BANDEJA_CLI} aplicada ${a.id}`);
      }
    }
    for (const s of this.b.solicitudes) {
      if (s.estado !== 'nueva' || !es(s.responsables)) continue;
      const adj = (s.adjuntos || []).length ? ` Adjuntos: ${una(s.adjuntos.map((a) => a.nombre).join(', '), 300)} — descárgalos con: ${BANDEJA_CLI} adjuntos ${s.id}` : '';
      lineas.push(`Solicitud nueva desde la oficina 3D de ${s.por}: «${una(s.encargo, 300)}» (área ${s.area}, para cuándo: ${una(s.paraCuando, 40) || 'sin fecha'}, material: ${una(s.material, 300) || 'ninguno'}).${adj} [sol:${s.id}] Conviértela en ficha en tablero.md (Pidió = ${s.por}) y marca: ${BANDEJA_CLI} tomada ${s.id}`);
    }
    const d = desde ? Date.parse(desde) : NaN;
    if (!isNaN(d)) {
      // va/cambios/solicitud ya salen arriba con su comando; aquí solo el resto
      const av = this.b.avisos.filter((a) => !['va', 'cambios', 'solicitud'].includes(a.tipo) && Date.parse(a.en) > d && this.paraPersona(a, persona)).slice(-10);
      for (const a of av) lineas.push(`Aviso: ${una(a.texto, 200)}`);
    }
    if (!lineas.length) return '';
    const cab = `[Oficina 3D] Novedades para ${persona}:`;
    let out = cab;
    for (const l of lineas) {
      if (out.length + l.length + 1 > 4000) break;
      out += `\n${l}`;
    }
    return out;
  }
  marcar(tipo, id, user) {
    const quien = personaDe(user) || una(user, 24) || 'sesión';
    const ahora = new Date().toISOString();
    if (tipo === 'aplicada') {
      const a = this.b.aprobaciones.find((x) => x.id === id);
      if (!a) return false;
      a.aplicada = true; a.aplicadaPor = quien; a.aplicadaEn = ahora;
    } else if (tipo === 'tomada') {
      const s = this.b.solicitudes.find((x) => x.id === id);
      if (!s) return false;
      s.estado = 'tomada'; s.tomadaPor = quien; s.tomadaEn = ahora;
    } else return false;
    this.guardar();
    this.onCambio();
    return true;
  }
}
