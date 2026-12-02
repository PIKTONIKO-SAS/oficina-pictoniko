// node --test plugin/office/bandeja.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { itemId } from './pendientes.mjs';
import {
  Bandeja, puedeAprobar, mensajePermiso, validarRuta, tipoArchivo, validarSolicitud, generarClave, hashClave, verificarClave, pidioDe, personaDe,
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
  assert.deepEqual(tipoArchivo('entregables/a.PDF'), { tipo: 'application/pdf', pdf: true });
  assert.equal(tipoArchivo('entregables/a.jpeg').tipo, 'image/jpeg');
  assert.equal(tipoArchivo('entregables/a.png').tipo, 'image/png');
  for (const e of ['md', 'html', 'svg', 'js', 'json', 'csv', 'css', 'py', 'txt', 'xyz']) {
    assert.equal(tipoArchivo(`entregables/a.${e}`).tipo, 'text/plain; charset=utf-8', e);
    assert.equal(tipoArchivo(`entregables/a.${e}`).pdf, false);
  }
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
