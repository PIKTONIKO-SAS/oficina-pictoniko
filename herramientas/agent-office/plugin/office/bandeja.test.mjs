// node --test plugin/office/bandeja.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { itemId } from './pendientes.mjs';
import {
  Bandeja, puedeAprobar, mensajePermiso, validarRuta, tipoArchivo, validarSolicitud, sanearNombre, TIPOS_PERMITIDOS, generarClave, hashClave, verificarClave, pidioDe, personaDe, puedeReabrir, buscarItem,
} from './bandeja-core.mjs';

test('itemId: estable y sin tildes/mayúsculas/espacios', () => {
  assert.equal(itemId('2026-12-01', 'Estrategia  Creativa'), itemId(' 2026-12-01 ', 'estrategia creativa'));
  assert.equal(itemId('2026-12-01', 'Diseño'), itemId('2026-12-01', 'DISENO'));
  assert.notEqual(itemId('2026-12-01', 'a'), itemId('2026-12-02', 'a'));
  assert.match(itemId('x', 'y'), /^[0-9a-f]{10}$/);
});

test('permisos del va', () => {
  const it = { responsables: ['Pic', 'Paola'] };
  assert.equal(puedeAprobar('Paola', it), true);
  assert.equal(puedeAprobar('Pic', it), true);
  assert.equal(puedeAprobar('Elkin', it), false);
  assert.equal(puedeAprobar('Juan Fernando', it), false);
  assert.equal(puedeAprobar(null, it), false);
  assert.equal(puedeAprobar('Pic', { responsables: [] }), true);
  assert.equal(puedeAprobar('Paola', { responsables: ['Pic'] }), false);
  assert.equal(mensajePermiso(it), 'Solo pueden dar el va: Paola o Pic');
  assert.equal(mensajePermiso({ responsables: ['Pic'] }), 'Solo puede dar el va: Pic');
});

test('validarRuta de /archivo', () => {
  for (const ok of ['entregables/a.md', 'propuestas/x/y z.pdf', 'informes/2026/a.png']) assert.equal(validarRuta(ok), ok);
  for (const mal of [
    '../CLAUDE.md', 'entregables/../CLAUDE.md', 'entregables/../../x', 'privado/x', 'CLAUDE.md', 'entregables', 'entregables/',
    'C:\\x', 'C:/x', 'entregables\\a.md', '/entregables/a.md', 'entregables//a.md', 'entregables/./a.md', '%2e%2e/x',
    'entregables/%2e%2e/CLAUDE.md', 'entregables/..%2fx', 'entregables/a\0.md', '', null, undefined, 5, `entregables/${'a'.repeat(300)}`,
    'entregables-x/a.md', 'Entregables/a.md', 'entregables/a:stream',
  ]) assert.equal(validarRuta(mal), null, String(mal));
});

test('tipos de archivo', () => {
  assert.deepEqual(tipoArchivo('entregables/a.PDF'), { tipo: 'application/pdf', pdf: true, adjunto: false });
  assert.equal(tipoArchivo('entregables/a.jpeg').tipo, 'image/jpeg');
  assert.equal(tipoArchivo('entregables/a.png').tipo, 'image/png');
  for (const e of ['md', 'html', 'svg', 'js', 'json', 'csv', 'css', 'py', 'txt', 'xyz']) {
    assert.equal(tipoArchivo(`entregables/a.${e}`).adjunto, false, e);
    assert.equal(tipoArchivo(`entregables/a.${e}`).tipo, 'text/plain; charset=utf-8', e);
    assert.equal(tipoArchivo(`entregables/a.${e}`).pdf, false);
  }
});

test('tabla de tipos: office y zip siempre como descarga con su mime', () => {
  const m = {
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', doc: 'application/msword',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', xls: 'application/vnd.ms-excel',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', ppt: 'application/vnd.ms-powerpoint',
    zip: 'application/zip',
  };
  for (const [e, mime] of Object.entries(m)) assert.deepEqual(tipoArchivo(`x/a.${e}`), { tipo: mime, pdf: false, adjunto: true }, e);
  assert.equal(tipoArchivo('x/a.csv').adjunto, false);
  assert.deepEqual(TIPOS_PERMITIDOS.slice().sort(), ['csv', 'doc', 'docx', 'gif', 'jpeg', 'jpg', 'md', 'pdf', 'png', 'ppt', 'pptx', 'txt', 'webp', 'xls', 'xlsx', 'zip']);
});

test('sanearNombre: sin rutas, tipos de la lista, tildes, 120 máx', () => {
  assert.equal(sanearNombre('../x.pdf').nombre, 'x.pdf');
  assert.equal(sanearNombre('a/b.pdf').nombre, 'b.pdf');
  assert.equal(sanearNombre('C:\\a\\b c.PNG').nombre, 'b c.png');
  assert.equal(sanearNombre('..\\..\\x.docx').nombre, 'x.docx');
  assert.equal(sanearNombre('Diseño año ñandú (v2)_final-1.pdf').nombre, 'Diseño año ñandú (v2)_final-1.pdf');
  assert.equal(sanearNombre('a<b>:c|d?.pdf').nombre, 'a_b__c_d_.pdf');
  assert.equal(sanearNombre('.oculto.md').nombre, 'oculto.md');
  assert.equal(sanearNombre('con.txt').nombre, '_con.txt');
  for (const mal of ['x.exe', 'x.pdf.exe', 'x', 'x.', '.pdf', 'x.html', 'x.svg', 'x.js', '', '   ', null, 5, 'a/']) {
    assert.ok(sanearNombre(mal).error, String(mal));
  }
  assert.equal(sanearNombre('x.exe').tipo, true);
  assert.equal(sanearNombre('x.pdf.exe').tipo, true);
  const largo = sanearNombre(`${'a'.repeat(300)}.xlsx`).nombre;
  assert.equal(largo.length, 120);
  assert.ok(largo.endsWith('.xlsx'));
});

test('validarRuta: privado/<nombre> sin subcarpetas', () => {
  for (const ok of ['privado/2026-12-02-informe.docx', 'privado/Diseño final.pdf', 'privado/a (2).zip']) assert.equal(validarRuta(ok), ok);
  for (const mal of [
    'privado/../x', 'privado/../x.pdf', 'privado/a/b.pdf', 'privado/x', 'privado/x.exe', 'privado/x.html', 'privado/.pdf', 'privado/.env.md',
    'privado', 'privado/', 'privado//a.pdf', 'privado/..\\a.pdf', 'privado/a%2e.pdf', 'privado/a:b.pdf', '/privado/a.pdf', 'Privado/a.pdf',
    'privado/a\0.pdf', 'privado/./a.pdf',
  ]) assert.equal(validarRuta(mal), null, String(mal));
});

test('validar solicitud', () => {
  assert.ok(validarSolicitud({ encargo: 'Hacer algo', area: 'Laboratorio' }).ok);
  assert.ok(validarSolicitud({ encargo: 'abc', area: 'Laboratorio' }).error);
  assert.ok(validarSolicitud({ encargo: 'Hacer algo', area: 'Otra' }).error);
  assert.ok(validarSolicitud({ encargo: 'Hacer algo', area: 'Estudio', paraCuando: 'x'.repeat(41) }).error);
  assert.ok(validarSolicitud({ encargo: 'Hacer algo', area: 'Estudio', material: 'x'.repeat(2001) }).error);
  assert.ok(validarSolicitud({ encargo: 'x'.repeat(501), area: 'Estudio' }).error);
});

test('claves: formato y verificación', () => {
  const c = generarClave();
  assert.match(c, /^([2-9A-HJKMNP-Z]{4}-){3}[2-9A-HJKMNP-Z]{4}$/);
  const h = hashClave(c);
  assert.ok(verificarClave(c, h));
  assert.ok(verificarClave(c.toLowerCase().replaceAll('-', ' '), h));
  assert.ok(!verificarClave('AAAA-AAAA-AAAA-AAAA', h));
  assert.ok(!verificarClave(c, null));
});

test('pidio y personas', () => {
  assert.deepEqual(pidioDe('Nicolás'), ['Pic']);
  assert.deepEqual(pidioDe('Paola'), ['Paola']);
  assert.equal(personaDe('juan  fernando'), 'Juan Fernando');
});

function nueva() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bandeja-test-'));
  const avisos = [];
  const b = new Bandeja(dir, { onAviso: (a) => avisos.push(a) });
  return { dir, b, avisos };
}
const ITEM = { id: 'aaaaaaaaaa', fecha: '2026-12-01', encargo: 'Estrategia creativa', pidio: 'Paola', responsables: ['Pic', 'Paola'] };

test('login con límite de intentos y sesión', () => {
  const { dir, b } = nueva();
  const c = generarClave();
  fs.writeFileSync(path.join(dir, 'claves.json'), JSON.stringify({ Paola: hashClave(c) }));
  assert.equal(b.login('Paola', 'mala', '1.1.1.1').status, 401);
  assert.equal(b.login('Elkin', c, '1.1.1.1').status, 401);
  const ok = b.login('paola', c, '1.1.1.1');
  assert.equal(ok.persona, 'Paola');
  assert.equal(b.personaDeSesion(ok.token), 'Paola');
  b.cerrarSesion(ok.token);
  assert.equal(b.personaDeSesion(ok.token), null);
  for (let i = 0; i < 5; i++) b.login('Paola', 'x', '2.2.2.2');
  assert.equal(b.login('Paola', c, '2.2.2.2').status, 429);
  assert.equal(b.login('Paola', c, '3.3.3.3').persona, 'Paola');
  // las sesiones sobreviven a un reinicio
  const t = b.login('Paola', c, '4.4.4.4').token;
  assert.equal(new Bandeja(dir).personaDeSesion(t), 'Paola');
});

test('va: aviso, estado, texto para sesiones y marcar aplicada', () => {
  const { b, avisos } = nueva();
  b.registrarVa('Paola', ITEM, 'va', '');
  assert.deepEqual(avisos[0].para, ['Pic']); // el autor no se avisa a sí mismo; pidió=Paola
  assert.equal(b.enriquecer(ITEM, 'Pic').estado, 'va');
  const t = b.textoSesion('Pic');
  assert.match(t, /^\[Oficina 3D\] Novedades para Pic:/);
  assert.match(t, /VA dado por Paola/);
  const id = /\[ap:([0-9a-f]{10})\]/.exec(t)[1];
  assert.ok(b.textoSesion('Paola').includes(id));
  assert.equal(b.textoSesion('Elkin'), '');
  assert.ok(b.marcar('aplicada', id, 'Pic'));
  assert.equal(b.textoSesion('Pic'), '');
  assert.equal(b.marcar('aplicada', 'noexiste00', 'Pic'), false);
});

test('solicitud: avisos y bandeja de sesión; tomada la quita', () => {
  const { b, avisos } = nueva();
  const s = b.registrarSolicitud('Juan Fernando', { encargo: 'Informe de medición', area: 'Laboratorio', paraCuando: '', material: '' });
  assert.deepEqual(avisos[0].para.sort(), ['Juan Fernando', 'Pic']);
  assert.match(b.textoSesion('Juan Fernando'), /Solicitud nueva desde la oficina 3D de Juan Fernando/);
  assert.match(b.textoSesion('Pic'), new RegExp(`\\[sol:${s.id}\\]`));
  assert.equal(b.textoSesion('Paola'), '');
  b.marcar('tomada', s.id, 'Juan Fernando');
  assert.equal(b.textoSesion('Juan Fernando'), '');
});

test('avisos: noLeidos y marcar leídos', () => {
  const { b } = nueva();
  b.registrarSolicitud('Paola', { encargo: 'Algo del estudio', area: 'Estudio', paraCuando: '', material: '' });
  assert.equal(b.listaAvisos('Pic').noLeidos, 1);
  assert.equal(b.listaAvisos('Paola').noLeidos, 1);
  assert.equal(b.listaAvisos('Elkin').noLeidos, 0);
  assert.equal(b.listaAvisos(null).noLeidos, 0);
  b.marcarLeidos('Pic');
  assert.equal(b.listaAvisos('Pic').noLeidos, 0);
  assert.equal(b.listaAvisos('Paola').noLeidos, 1);
});

test('nuevos pendientes: la primera vez solo siembra', () => {
  const { b, avisos } = nueva();
  assert.equal(b.detectarNuevos([ITEM]), 0);
  assert.equal(avisos.length, 0);
  assert.equal(b.detectarNuevos([ITEM]), 0);
  const otro = { ...ITEM, id: 'bbbbbbbbbb', encargo: 'Otro', responsables: ['Juan Fernando'] };
  assert.equal(b.detectarNuevos([ITEM, otro]), 1);
  assert.equal(avisos[0].tipo, 'nuevo-pendiente');
  assert.deepEqual(avisos[0].para.sort(), ['Juan Fernando', 'Pic']);
  assert.equal(b.detectarNuevos([ITEM, otro]), 0);
});

test('pedido-chat: ignora a Pic y no duplica', () => {
  const { b, avisos } = nueva();
  assert.equal(b.pedidoChat('Pic', 'hola'), null);
  assert.ok(b.pedidoChat('Paola', 'Haz un carrusel'));
  assert.equal(b.pedidoChat('Paola', 'Haz un carrusel'), null);
  assert.equal(avisos[0].texto, 'Paola le pidió a la oficina: Haz un carrusel');
  assert.deepEqual(avisos[0].para, ['Pic']);
});

test('adjuntos: subir tmp, validar por persona, mover a la solicitud y avisar', () => {
  const { dir, b, avisos } = nueva();
  const buf = Buffer.from('%PDF-1.4 demo');
  const a1 = b.subirTmp('Paola', 'brief.pdf', 'pdf', buf);
  const a2 = b.subirTmp('Paola', 'brief.pdf', 'pdf', buf);
  assert.ok(fs.existsSync(path.join(dir, 'adjuntos', '_tmp', `${a1.id}__brief.pdf`)));
  assert.ok(b.validarAdjuntos('Pic', [a1.id]).error); // otra persona
  assert.ok(b.validarAdjuntos('Paola', ['noexiste00']).error);
  assert.ok(b.validarAdjuntos('Paola', ['__proto__']).error);
  assert.ok(b.validarAdjuntos('Paola', Array.from({ length: 11 }, (_, i) => String(i))).error);
  const v = b.validarAdjuntos('Paola', [a1.id, a2.id]);
  const s = b.registrarSolicitud('Paola', { encargo: 'Hacer algo', area: 'Estudio', paraCuando: '', material: '' }, v.ok);
  assert.deepEqual(s.adjuntos.map((a) => a.nombre), ['brief.pdf', 'brief (2).pdf']);
  assert.match(avisos[0].texto, /\(2 adjuntos\)/);
  assert.ok(b.buscarAdjunto(s.id, a1.id).file.startsWith(fs.realpathSync(path.join(dir, 'adjuntos', s.id))));
  assert.equal(b.buscarAdjunto(s.id, 'ffffffffff'), null);
  assert.equal(b.buscarAdjunto('ffffffffff', a1.id), null);
  assert.ok(b.validarAdjuntos('Paola', [a1.id]).error); // ya usado
  const t = b.textoSesion('Pic');
  assert.match(t, /Adjuntos: brief\.pdf, brief \(2\)\.pdf — descárgalos con: .*bandeja\.mjs adjuntos /);
  assert.ok(t.includes(`adjuntos ${s.id}`));
  // sobrevive a un reinicio y al limpiar tmp de más de 24 h
  const viejo = b.subirTmp('Paola', 'viejo.png', 'png', buf);
  b.b.adjuntosTmp[viejo.id].en = new Date(Date.now() - 25 * 3_600_000).toISOString();
  b.guardar();
  const b2 = new Bandeja(dir);
  assert.equal(b2.b.adjuntosTmp[viejo.id], undefined);
  assert.ok(!fs.existsSync(path.join(dir, 'adjuntos', '_tmp', `${viejo.id}__viejo.png`)));
});

test('entregables privados: fecha, sin duplicar, sufijo, aviso y listado', () => {
  const { dir, b, avisos } = nueva();
  const r = b.subirPrivado('Paola', 'informe.docx', 'Informe del cliente', Buffer.from('x'));
  assert.match(r.nombre, /^\d{4}-\d{2}-\d{2}-informe\.docx$/);
  assert.equal(avisos[0].tipo, 'entregable');
  assert.equal(avisos[0].texto, `Paola subió el entregable privado ${r.nombre} (Informe del cliente)`);
  assert.deepEqual(avisos[0].para.sort(), ['Elkin', 'Juan Fernando', 'Pic']);
  const r2 = b.subirPrivado('Paola', 'informe.docx', '', Buffer.from('y'));
  assert.match(r2.nombre, /^\d{4}-\d{2}-\d{2}-informe \(2\)\.docx$/);
  const r3 = b.subirPrivado('Pic', '2026-01-05-plan.pdf', '', Buffer.from('z'));
  assert.equal(r3.nombre, '2026-01-05-plan.pdf');
  const l = b.listaPrivados();
  assert.equal(l.length, 3);
  assert.deepEqual([l[0].fuente, l[0].carpeta, l[0].path, l[0].subidoPor], ['privado', 'privado', 'privado/2026-01-05-plan.pdf', 'Pic']);
  assert.ok(b.buscarPrivado(r.nombre).startsWith(fs.realpathSync(path.join(dir, 'entregables'))));
  assert.equal(b.buscarPrivado('../bandeja.json'), null);
  assert.equal(b.buscarPrivado('noexiste.pdf'), null);
  assert.equal(new Bandeja(dir).listaPrivados().length, 3);
});

test('buscarItem: id, fragmento único, ninguno y ambiguo (sin tildes)', () => {
  const items = [
    { id: 'aaaaaaaaaa', encargo: 'Plan de prospección y base de correos' },
    { id: 'bbbbbbbbbb', encargo: 'Banco de correos de prospección' },
    { id: 'cccccccccc', encargo: 'Skill «humanizar» en español' },
  ];
  assert.equal(buscarItem(items, 'bbbbbbbbbb').item.id, 'bbbbbbbbbb');
  assert.equal(buscarItem(items, 'HUMANIZAR').item.id, 'cccccccccc');
  assert.equal(buscarItem(items, 'espanol').item.id, 'cccccccccc');
  assert.equal(buscarItem(items, 'banco').item.id, 'bbbbbbbbbb');
  assert.deepEqual(buscarItem(items, 'prospeccion').candidatos.map((i) => i.id), ['aaaaaaaaaa', 'bbbbbbbbbb']);
  assert.equal(buscarItem(items, 'zzz').ninguno, true);
  assert.equal(buscarItem(items, '  ').vacio, true);
});

test('permisos de decision y reabrir', () => {
  const solo = { responsables: ['Pic'] };
  assert.equal(puedeAprobar('Paola', solo), false); // va/cambios: 403 en la ruta
  assert.equal(puedeReabrir('Paola', solo, []), false);
  assert.equal(puedeReabrir('Pic', solo, []), true);
  assert.equal(puedeReabrir('Elkin', ITEM, []), false);
  assert.equal(puedeReabrir('Elkin', ITEM, [{ decision: 'cambios', por: 'Elkin' }]), true); // quien pidió los cambios
  assert.equal(puedeReabrir('Paola', ITEM, []), true); // responsable
});

test('decision desde el chat: estado, aplicada, aviso y reabrir', () => {
  const { b, avisos } = nueva();
  b.registrarVa('Paola', ITEM, 'cambios', 'cambiar tipografía', { origen: 'chat', aplicada: true });
  let e = b.enriquecer(ITEM, 'Pic');
  assert.equal(e.estado, 'cambios');
  assert.equal(e.aprobaciones[0].origen, 'chat');
  assert.equal(b.textoSesion('Pic'), ''); // aplicada: no vuelve como novedad
  assert.match(avisos[0].texto, /\(desde el chat\)$/);
  b.registrarVa('Paola', ITEM, 'reabrir', '', { origen: 'chat', aplicada: true });
  e = b.enriquecer(ITEM, 'Pic');
  assert.equal(e.estado, 'pendiente');
  assert.equal(avisos[1].tipo, 'reabierto');
  assert.match(avisos[1].texto, /volvió a poner «Estrategia creativa» esperando el va \(desde el chat\)/);
  assert.equal(b.textoSesion('Pic'), '');
  // vaPic: solo cuenta la ronda actual
  b.registrarVa('Paola', ITEM, 'va', '', { origen: 'chat', aplicada: true });
  e = b.enriquecer(ITEM, 'Pic');
  assert.equal(e.estado, 'va'); assert.equal(e.vaPic, false);
  b.registrarVa('Pic', ITEM, 'va', '', { origen: 'chat', aplicada: true });
  assert.equal(b.enriquecer(ITEM, 'Pic').vaPic, true);
  b.registrarVa('Pic', ITEM, 'reabrir', '', { aplicada: true });
  assert.equal(b.enriquecer(ITEM, 'Pic').vaPic, false);
  // los de En curso no se aprueban
  const ec = b.enriquecer({ ...ITEM, id: 'dddddddddd', seccion: 'en-curso' }, 'Pic');
  assert.deepEqual([ec.estado, ec.puedoAprobar], ['en-curso', false]);
});
