// PICTONIKO: API de la vista 3D (identidad personal, va, solicitudes, avisos, entregables)
// y de las sesiones de Claude (/bandeja/*). Se engancha en server.mjs detrás de gate() y del chequeo de Origin.
import fs from 'node:fs';
import path from 'node:path';
import { getPendientes, getEntregables, refrescar, run, PERSONAS } from './pendientes.mjs';
import {
  Bandeja, dataDir, personaDe, puedeAprobar, mensajePermiso, validarRuta, tipoArchivo, validarSolicitud,
} from './bandeja-core.mjs';

const MAX_BODY = 20_000;
const MAX_ARCHIVO = 25 * 1024 * 1024;
const COOKIE = 'office_p';
const SESION_SEG = 60 * 86_400;

const cleanUser = (u) => String(u || '').replace(/[^\p{L}\p{N} ._-]/gu, '').slice(0, 24);

export function crearApi({ project, broadcast }) {
  const bandeja = new Bandeja(dataDir(project), {
    onAviso: (aviso) => broadcast({ hook: 'Aviso', aviso }),
    onCambio: () => broadcast({ hook: 'Bandeja' }),
  });

  const json = (res, code, obj, headers = {}) => {
    res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers }).end(JSON.stringify(obj));
  };
  const err = (res, code, error) => json(res, code, { error });

  const tokenSesion = (req) => {
    const m = /(?:^|;\s*)office_p=([0-9a-f]{64})/.exec(req.headers.cookie || '');
    return m ? m[1] : '';
  };
  const quien = (req) => bandeja.personaDeSesion(tokenSesion(req));
  const cookie = (v, max) => `${COOKIE}=${v}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${max}`;

  // POST desde el navegador: JSON y, si trae Origin, el mismo host. Devuelve el cuerpo o null (ya respondió).
  const leerPost = (req, res, { navegador = true } = {}) => new Promise((resolve) => {
    if (!String(req.headers['content-type'] || '').includes('application/json')) { err(res, 415, 'Se espera application/json'); return resolve(null); }
    const origin = req.headers.origin;
    if (navegador ? (origin && origin !== `http://${req.headers.host}`) : origin) { err(res, 403, 'Origen no permitido'); return resolve(null); }
    let body = '';
    let corto = false;
    req.on('data', (c) => {
      if (corto) return;
      body += c;
      if (body.length > MAX_BODY) { corto = true; err(res, 413, 'Cuerpo demasiado grande'); req.resume(); resolve(null); }
    });
    req.on('end', () => {
      if (corto) return;
      try {
        const o = body ? JSON.parse(body) : {};
        if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error();
        resolve(o);
      } catch { err(res, 400, 'JSON inválido'); resolve(null); }
    });
    req.on('error', () => resolve(null));
  });

  async function revisar() {
    try {
      const d = await getPendientes(project);
      bandeja.detectarNuevos(d.items);
    } catch { /* sin tablero: se reintenta */ }
  }

  async function archivo(res, ruta) {
    const headers = (tipo, pdf, len) => ({
      'content-type': tipo.tipo, 'content-length': len, 'x-content-type-options': 'nosniff',
      'content-disposition': 'inline', 'cache-control': 'no-store',
      ...(pdf ? {} : { 'content-security-policy': "sandbox; default-src 'none'; img-src 'self'" }),
    });
    const tipo = tipoArchivo(ruta);
    let buf = null;
    await refrescar(project);
    try {
      buf = await run(['-C', project, 'cat-file', 'blob', `origin/main:${ruta}`], 10_000, { encoding: 'buffer', maxBuffer: MAX_ARCHIVO + 1 });
    } catch (e) {
      if (e && e.code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER') return err(res, 413, 'Archivo demasiado grande');
    }
    if (!buf) {
      try {
        const raiz = fs.realpathSync(path.join(project, ruta.split('/')[0]));
        const real = fs.realpathSync(path.join(project, ruta));
        if (!real.startsWith(raiz + path.sep) || !fs.statSync(real).isFile()) return err(res, 404, 'No existe');
        if (fs.statSync(real).size > MAX_ARCHIVO) return err(res, 413, 'Archivo demasiado grande');
        buf = fs.readFileSync(real);
      } catch { return err(res, 404, 'No existe'); }
    }
    if (buf.length > MAX_ARCHIVO) return err(res, 413, 'Archivo demasiado grande');
    res.writeHead(200, headers(tipo, tipo.pdf, buf.length)).end(buf);
  }

  // Devuelve true si la petición era de esta API (y ya se respondió o se está respondiendo).
  function handle(req, res) {
    const u = new URL(req.url, 'http://x');
    const p = u.pathname;
    const m = req.method;
    const ip = req.socket.remoteAddress || '';
    const guard = (fn) => { Promise.resolve().then(fn).catch(() => { if (!res.headersSent) err(res, 500, 'Error interno'); }); return true; };

    if (m === 'GET' && p === '/yo') {
      json(res, 200, { persona: quien(req), personas: PERSONAS });
      return true;
    }
    if (m === 'POST' && p === '/login') return guard(async () => {
      const b = await leerPost(req, res); if (!b) return;
      const r = bandeja.login(b.persona, b.clave, ip);
      if (r.error) return err(res, r.status, r.error);
      json(res, 200, { persona: r.persona }, { 'set-cookie': cookie(r.token, SESION_SEG) });
    });
    if (m === 'POST' && p === '/logout') return guard(async () => {
      const b = await leerPost(req, res); if (!b) return;
      bandeja.cerrarSesion(tokenSesion(req));
      json(res, 200, { ok: true }, { 'set-cookie': cookie('', 0) });
    });

    if (m === 'GET' && p === '/pendientes') return guard(async () => {
      try {
        const d = await getPendientes(project);
        const persona = quien(req);
        json(res, 200, { ...d, items: d.items.map((it) => bandeja.enriquecer(it, persona)) });
      } catch { err(res, 500, 'no se pudo leer tablero.md'); }
    });

    if (m === 'POST' && p === '/va') return guard(async () => {
      const b = await leerPost(req, res); if (!b) return;
      const persona = quien(req);
      if (!persona) return err(res, 401, 'Identifícate con tu clave personal');
      if (typeof b.itemId !== 'string' || !['va', 'cambios'].includes(b.decision)) return err(res, 400, 'Datos inválidos');
      const comentario = b.comentario == null ? '' : b.comentario;
      if (typeof comentario !== 'string' || comentario.length > 1000) return err(res, 400, 'Comentario inválido (máx 1000 caracteres)');
      if (b.decision === 'cambios' && !comentario.trim()) return err(res, 400, 'Explica qué cambios pides');
      let d;
      try { d = await getPendientes(project); } catch { return err(res, 500, 'no se pudo leer tablero.md'); }
      const item = d.items.find((i) => i.id === b.itemId);
      if (!item) return err(res, 404, 'Ese encargo ya no está esperando el va');
      if (!puedeAprobar(persona, item)) return err(res, 403, mensajePermiso(item));
      bandeja.registrarVa(persona, item, b.decision, comentario.trim());
      json(res, 200, bandeja.enriquecer(item, persona));
    });

    if (m === 'GET' && p === '/entregables') return guard(async () => json(res, 200, await getEntregables(project)));

    if (m === 'GET' && p === '/archivo') return guard(async () => {
      const ruta = validarRuta(u.searchParams.get('path'));
      if (!ruta) return err(res, 400, 'Ruta no permitida');
      await archivo(res, ruta);
    });

    if (m === 'POST' && p === '/solicitud') return guard(async () => {
      const b = await leerPost(req, res); if (!b) return;
      const persona = quien(req);
      if (!persona) return err(res, 401, 'Identifícate con tu clave personal');
      const v = validarSolicitud(b);
      if (v.error) return err(res, 400, v.error);
      json(res, 200, bandeja.registrarSolicitud(persona, v.ok));
    });
    if (m === 'GET' && p === '/solicitudes') { json(res, 200, { items: bandeja.listaSolicitudes() }); return true; }

    if (m === 'GET' && p === '/avisos') { json(res, 200, bandeja.listaAvisos(quien(req))); return true; }
    if (m === 'POST' && p === '/avisos/leidos') return guard(async () => {
      const b = await leerPost(req, res); if (!b) return;
      const persona = quien(req);
      if (!persona) return err(res, 401, 'Identifícate con tu clave personal');
      bandeja.marcarLeidos(persona);
      json(res, 200, { ok: true });
    });

    // ---- sesiones de Claude (token del equipo, sin Origin) ----
    if (m === 'GET' && p === '/bandeja/sesion') {
      if (req.headers.origin) { err(res, 403, 'Origen no permitido'); return true; }
      const t = bandeja.textoSesion(u.searchParams.get('user'), u.searchParams.get('desde'));
      res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }).end(t);
      return true;
    }
    if (m === 'POST' && p === '/bandeja/marcar') return guard(async () => {
      const b = await leerPost(req, res, { navegador: false }); if (!b) return;
      if (!['aplicada', 'tomada'].includes(b.tipo) || typeof b.id !== 'string') return err(res, 400, 'Datos inválidos');
      if (!bandeja.marcar(b.tipo, b.id, cleanUser(b.user))) return err(res, 404, 'No existe ese id');
      json(res, 200, { ok: true });
    });
    return false;
  }

  // Eventos de hooks (antes de tagUser): avisa a Pic de lo que otros piden en su chat
  function onEvent(ev) {
    try {
      if (ev && ev.hook === 'UserPromptSubmit' && ev.user && typeof ev.prompt === 'string') {
        const user = cleanUser(ev.user);
        if (user) bandeja.pedidoChat(user, ev.prompt);
      }
    } catch {}
  }

  function arrancar() {
    revisar();
    setInterval(revisar, 60_000).unref();
  }

  return { handle, onEvent, arrancar, bandeja };
}
