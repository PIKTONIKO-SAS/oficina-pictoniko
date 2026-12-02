#!/usr/bin/env node
// PICTONIKO: claves personales de la oficina 3D (se crean en el computador SERVIDOR).
//   node claves.mjs crear <Persona|todas>   genera la clave, guarda solo su hash y la muestra UNA vez
//   node claves.mjs lista                   personas con clave (nunca muestra claves)
// Datos en AGENT_OFFICE_DATA o <proyecto>/privado/oficina-3d/ (proyecto = AGENT_OFFICE_PROJECT o la carpeta actual).
import path from 'node:path';
import { PERSONAS, personaDe, dataDir, leerJson, escribirJson, generarClave, hashClave } from './bandeja-core.mjs';

const file = path.join(dataDir(process.env.AGENT_OFFICE_PROJECT || process.cwd()), 'claves.json');
const [cmd, ...rest] = process.argv.slice(2);
const claves = leerJson(file, {});

if (cmd === 'crear') {
  const arg = rest.join(' ').trim();
  const quienes = arg.toLowerCase() === 'todas' ? PERSONAS : [personaDe(arg)];
  if (!quienes[0]) {
    console.error(`Uso: node claves.mjs crear <${PERSONAS.join('|')}|todas>`);
    process.exit(1);
  }
  const nuevas = {};
  for (const p of quienes) {
    nuevas[p] = generarClave();
    claves[p] = hashClave(nuevas[p]);
  }
  escribirJson(file, claves);
  console.log('Claves nuevas (se muestran una sola vez; entrégalas por privado y no las guardes en archivos):\n');
  for (const [p, c] of Object.entries(nuevas)) console.log(`  ${p.padEnd(14)} ${c}`);
  console.log(`\nGuardado el hash en ${file}`);
} else if (cmd === 'lista') {
  const con = PERSONAS.filter((p) => claves[p]);
  console.log(con.length ? `Con clave: ${con.join(', ')}` : 'Nadie tiene clave todavía.');
  const sin = PERSONAS.filter((p) => !claves[p]);
  if (sin.length) console.log(`Sin clave: ${sin.join(', ')}`);
} else {
  console.error('Uso: node claves.mjs crear <Persona|todas> | lista');
  process.exit(1);
}
