// node --test plugin/office/pendientes.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parsePendientes, parseEnCurso, detectarResponsables } from './pendientes.mjs';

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

test('parseEnCurso: filas de «En curso», sin mezclar con Esperando', () => {
  const md = `## Esperando tu «va»\n\n| Fecha | Encargo | Pidió | Responsable del «va» | Empleado | Entregable |\n|---|---|---|---|---|---|\n| 2026-12-01 | Uno | Paola | Pic | Jefe | a.md |\n\n## En curso\n\n| Fecha | Encargo | Empleado | Nota |\n|---|---|---|---|\n| 2026-12-02 | Rehacer brochure | paola | espera a Pic \\| urgente |\n\n## En cola\n\n| Fecha | Encargo | Para quién |\n|---|---|---|\n| x | Cola | Todos |\n`;
  assert.deepEqual(parseEnCurso(md), [{ fecha: '2026-12-02', encargo: 'Rehacer brochure', empleado: 'paola', nota: 'espera a Pic | urgente', responsables: ['Pic', 'Paola'] }]);
  assert.equal(parsePendientes(md).length, 1);
  assert.deepEqual(parseEnCurso('nada'), []);
});

test('tablero real: ambas secciones se leen sin errores', () => {
  const md = fs.readFileSync(new URL('../../../../tablero.md', import.meta.url), 'utf8');
  assert.ok(parsePendientes(md).length > 0);
  const ec = parseEnCurso(md);
  assert.ok(Array.isArray(ec));
  for (const it of ec) assert.ok(it.encargo && Array.isArray(it.responsables));
});
