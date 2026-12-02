// node --test plugin/office/pendientes.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePendientes, detectarResponsables } from './pendientes.mjs';

test('responsables', () => {
  assert.deepEqual(detectarResponsables('Paola (creativo) + Pic (contenido propio)'), ['Pic', 'Paola']);
  assert.deepEqual(detectarResponsables('Pic + Paola'), ['Pic', 'Paola']);
  assert.deepEqual(detectarResponsables('juan  fernando'), []);
  assert.deepEqual(detectarResponsables('Juan Fernando'), ['Juan Fernando']);
  assert.deepEqual(detectarResponsables('Pico'), []);
});

test('tabla', () => {
  const md = `# T\n\n## Esperando tu «va»\n\n| Fecha | Encargo | Pidió | Responsable del «va» | Empleado | Entregable |\n|---|---|---|---|---|---|\n| 2026-12-01 | Uno | Paola | Pic + Paola | Jefe | \`a.md\` |\n\n## En curso\n\n| Fecha | Encargo | Empleado | Nota |\n|---|---|---|---|\n| x | No debe salir | y | z |\n`;
  const r = parsePendientes(md);
  assert.equal(r.length, 1);
  assert.deepEqual(r[0], { fecha: '2026-12-01', encargo: 'Uno', pidio: 'Paola', responsables: ['Pic', 'Paola'], empleado: 'Jefe', entregable: 'a.md' });
  assert.deepEqual(parsePendientes('nada'), []);
});
