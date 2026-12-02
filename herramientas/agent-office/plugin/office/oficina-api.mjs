// PICTONIKO: API de la vista 3D (identidad personal, va, solicitudes, avisos, entregables)
// y de las sesiones de Claude (/bandeja/*). Se engancha en server.mjs detrás de gate() y del chequeo de Origin.
import fs from 'node:fs';
import path from 'node:path';
import { getPendientes, getEntregables, refrescar, run, PERSONAS } from './pendientes.mjs';
import {
  Bandeja, dataDir, personaDe, puedeAprobar, puedeReabrir, buscarItem, mensajePermiso, validarRuta, tipoArchivo, validarSolicitud,
  sanearNombre, MAX_ARCHIVO, CARPETA_PRIVADA,
} from './bandeja-core.mjs';

const MAX_BODY = 20_000;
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

  // POST binario crudo (application/octet-stream). Las comprobaciones previas las hace el llamador con
  // rechazar(); aquí solo se lee el cuerpo con tope de MAX_ARCHIVO. Devuelve Buffer o null (ya respondió).
  const rechazar = (req, res, code, error) => {
    json(res, code, { error }, { connection: 'close' });
    let n = 0; // se descarta lo que siga llegando, con tope
    req.on('data', (c) => { n += c.length; if (n > MAX_ARCHIVO + 1_048_576) req.destroy(); });
    req.on('error', () => {});
    req.resume();
    return null;
  };
  // Origen + tipo de contenido. navegador=true: Origin ausente o igual al host; false: sin Origin. Devuelve true si pasa.
  const previoBinario = (req, res, { navegador }) => {
    const origin = req.headers.origin;
    if (navegador ? (origin && origin !== `http://${req.headers.host}`) : origin) { rechazar(req, res, 403, 'Origen no permitido'); return false; }
    if (!String(req.headers['content-type'] || '').toLowerCase().startsWith('application/octet-stream')) { rechazar(req, res, 415, 'Se espera application/octet-stream'); return false; }
    return true;
  };
  const leerBinario = (req, res) => new Promise((resolve) => {
    const len = Number(req.headers['content-length']);
    if (len > MAX_ARCHIVO) return resolve(rechazar(req, res, 413, 'Archivo demasiado grande (máx 25 MB)'));
    const trozos = [];
    let total = 0;
    let corto = false;
    req.on('data', (c) => {
      if (corto) return;
      total += c.length;
      if (total > MAX_ARCHIVO) { corto = true; trozos.length = 0; resolve(rechazar(req, res, 413, 'Archivo demasiado grande (máx 25 MB)')); return; }
      trozos.push(c);
    });
    req.on('end', () => { if (!corto) resolve(Buffer.concat(trozos)); });
    req.on('error', () => resolve(null));
  });

  async function revisar() {
    try {
      const d = await getPendientes(project);
      bandeja.detectarNuevos(d.items);
    } catch { /* sin tablero: se reintenta */ }
  }

  // Cabeceras de un archivo servido. Office/zip siempre como descarga; con descargar=1 cualquiera.
  const cabeceras = (nombre, tipo, len, descargar) => {
    const enc = encodeURIComponent(nombre).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
    const adjunto = descargar || tipo.adjunto;
    return {
      'content-type': tipo.tipo, 'content-length': len, 'x-content-type-options': 'nosniff',
      'content-disposition': adjunto ? `attachment; filename*=UTF-8''${enc}` : 'inline', 'cache-control': 'no-store',
      ...(tipo.pdf ? {} : { 'content-security-policy': "sandbox; default-src 'none'; img-src 'self'" }),
    };
  };

  async function archivo(res, ruta, descargar) {
    const nombre = path.posix.basename(ruta);
    const tipo = tipoArchivo(ruta);
    let buf = null;
    if (ruta.split('/')[0] === CARPETA_PRIVADA) { // entregables privados: <data>/entregables, nunca git
      const real = bandeja.buscarPrivado(nombre);
      if (!real) return err(res, 404, 'No existe');
      if (fs.statSync(real).size > MAX_ARCHIVO) return err(res, 413, 'Archivo demasiado grande');
      buf = fs.readFileSync(real);
      return void res.writeHead(200, cabeceras(nombre, tipo, buf.length, descargar)).end(buf);
    }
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
    res.writeHead(200, cabeceras(nombre, tipo, buf.length, descargar)).end(buf);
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
        json(res, 200, { ...d, items: [...d.items, ...(d.enCurso || [])].map((it) => bandeja.enriquecer(it, persona)) });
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

    if (m === 'GET' && p === '/entregables') return guard(async () => {
      const d = await getEntregables(project);
      // privados primero (más recientes arriba), luego los de GitHub
      json(res, 200, { ...d, items: [...bandeja.listaPrivados(), ...d.items.map((i) => ({ ...i, fuente: 'github' }))] });
    });

    if (m === 'GET' && p === '/archivo') return guard(async () => {
      const ruta = validarRuta(u.searchParams.get('path'));
      if (!ruta) return err(res, 400, 'Ruta no permitida');
      // PICTONIKO: lo confidencial de clientes solo con clave personal (no basta la clave del equipo)
      if (ruta.split('/')[0] === CARPETA_PRIVADA && !quien(req)) return err(res, 401, 'Identifícate para ver entregables privados');
      await archivo(res, ruta, u.searchParams.get('descargar') === '1');
    });

    if (m === 'POST' && p === '/solicitud') return guard(async () => {
      const b = await leerPost(req, res); if (!b) return;
      const persona = quien(req);
      if (!persona) return err(res, 401, 'Identifícate con tu clave personal');
      const v = validarSolicitud(b);
      if (v.error) return err(res, 400, v.error);
      const adj = bandeja.validarAdjuntos(persona, b.adjuntos);
      if (adj.error) return err(res, 400, adj.error);
      json(res, 200, bandeja.registrarSolicitud(persona, v.ok, adj.ok));
    });

    // ---- adjuntos de solicitudes ----
    if (m === 'POST' && p === '/adjuntos') return guard(async () => {
      if (!previoBinario(req, res, { navegador: true })) return;
      const persona = quien(req);
      if (!persona) return void rechazar(req, res, 401, 'Identifícate con tu clave personal');
      const n = sanearNombre(u.searchParams.get('nombre'));
      if (n.error) return void rechazar(req, res, n.tipo ? 415 : 400, n.error);
      const buf = await leerBinario(req, res); if (!buf) return;
      if (!buf.length) return err(res, 400, 'Archivo vacío');
      json(res, 200, bandeja.subirTmp(persona, n.nombre, n.ext, buf));
    });
    if (m === 'GET' && p === '/adjunto') return guard(async () => {
      // navegador con sesión personal, o sesión de Claude (Node: sin Origin ni cabeceras Sec-Fetch)
      if (!quien(req) && (req.headers.origin || req.headers['sec-fetch-site'])) return err(res, 401, 'Identifícate con tu clave personal');
      const sol = u.searchParams.get('sol');
      const id = u.searchParams.get('id');
      const a = /^[0-9a-f]{10}$/.test(sol || '') && /^[0-9a-f]{10}$/.test(id || '') ? bandeja.buscarAdjunto(sol, id) : null;
      if (!a) return err(res, 404, 'No existe');
      const buf = fs.readFileSync(a.file);
      res.writeHead(200, cabeceras(a.nombre, tipoArchivo(a.nombre), buf.length, u.searchParams.get('descargar') === '1')).end(buf);
    });

    // ---- entregables privados (solo sesiones de Claude: token del equipo, sin Origin) ----
    if (m === 'POST' && p === '/entregables-privados') return guard(async () => {
      if (!previoBinario(req, res, { navegador: false })) return;
      const user = personaDe(cleanUser(u.searchParams.get('user')));
      if (!user) return void rechazar(req, res, 400, 'user inválido');
      const n = sanearNombre(u.searchParams.get('nombre'));
      if (n.error) return void rechazar(req, res, n.tipo ? 415 : 400, n.error);
      const encargo = u.searchParams.get('encargo') || '';
      if (encargo.length > 200) return void rechazar(req, res, 400, 'encargo demasiado largo (máx 200)');
      const buf = await leerBinario(req, res); if (!buf) return;
      if (!buf.length) return err(res, 400, 'Archivo vacío');
      const r = bandeja.subirPrivado(user, n.nombre, encargo, buf);
      json(res, 200, { nombre: r.nombre, tam: r.tam, ext: r.ext, path: `${CARPETA_PRIVADA}/${r.nombre}` });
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
    // va / cambios / reabrir dado en el CHAT de una sesión: `item` = id exacto o fragmento del encargo.
    if (m === 'POST' && p === '/bandeja/decision') return guard(async () => {
      const b = await leerPost(req, res, { navegador: false }); if (!b) return;
      const persona = personaDe(cleanUser(b.user));
      if (!persona) return err(res, 400, 'user inválido');
      if (typeof b.item !== 'string' || !b.item.trim() || b.item.length > 300 || !['va', 'cambios', 'reabrir'].includes(b.decision)) return err(res, 400, 'Datos inválidos');
      const comentario = b.comentario == null ? '' : b.comentario;
      if (typeof comentario !== 'string' || comentario.length > 1000) return err(res, 400, 'Comentario inválido (máx 1000 caracteres)');
      if (b.decision === 'cambios' && !comentario.trim()) return err(res, 400, 'Explica qué cambios pides');
      let d;
      try { d = await getPendientes(project); } catch { return err(res, 500, 'no se pudo leer tablero.md'); }
      const lista = (arr) => arr.map((i) => ({ id: i.id, encargo: i.encargo }));
      const r = buscarItem(d.items, b.item);
      if (r.ninguno) return json(res, 404, { error: 'Ningún encargo esperando el va coincide', pendientes: lista(d.items) });
      if (r.candidatos) return json(res, 409, { error: 'Varios encargos coinciden; usa el id', candidatos: lista(r.candidatos) });
      const item = r.item;
      if (b.decision === 'reabrir') {
        if (!puedeReabrir(persona, item, bandeja.aprobacionesDe(item.id))) return err(res, 403, mensajePermiso(item));
        if (bandeja.enriquecer(item, persona).estado === 'pendiente') return err(res, 409, 'Ese encargo ya está esperando el va');
      } else if (!puedeAprobar(persona, item)) return err(res, 403, mensajePermiso(item));
      bandeja.registrarVa(persona, item, b.decision, comentario.trim(), { origen: 'chat', aplicada: true });
      json(res, 200, bandeja.enriquecer(item, persona));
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
