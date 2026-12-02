// Prueba de punta a punta: el glosario del dictado aprende solo.
// Dos técnicos corrigen la misma palabra al dictar y el término aparece en
// Administración > Catálogos > Glosario como "Aprendido", sin aprobarlo.
// Requisitos: Supabase local con los datos de prueba y la app en marcha (npm run dev).
// Uso: node scripts/pruebas/glosario-aprende.e2e.cjs
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3000';
const CAPTURAS = process.env.CAPTURAS;
const env = Object.fromEntries(
  fs.readFileSync(path.join(__dirname, '../../.env.local'), 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]),
);
const SB = env.NEXT_PUBLIC_SUPABASE_URL;
const CLAVE = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const PALABRA = 'flaxer' + Date.now().toString(36).slice(-4); // única en cada corrida
const TERMINO = 'flasher';
let fallos = 0;
const comprobar = (c, t) => { console.log((c ? 'OK   ' : 'FALLA') + ' ' + t); if (!c) fallos++; };

async function dictar(email) {
  const sesion = await fetch(`${SB}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: CLAVE, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'Rptech2026!' }),
  }).then((r) => r.json());
  const r = await fetch(`${SB}/rest/v1/rpc/registrar_dictado`, {
    method: 'POST',
    headers: { apikey: CLAVE, Authorization: `Bearer ${sesion.access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_palabras: 20, p_correcciones: [{ dictado: PALABRA, corregido: TERMINO }], p_proveedor: 'prueba' }),
  });
  if (!r.ok) throw new Error(`registrar_dictado: ${r.status} ${await r.text()}`);
}

(async () => {
  await dictar('tecnico1@rptech.test');
  await dictar('tecnico2@rptech.test');

  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } });
  await p.goto(BASE + '/login');
  await p.fill('#email', 'gerente@rptech.test');
  await p.fill('#password', 'Rptech2026!');
  await p.click('button[type=submit]');
  await p.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 60000 });
  await p.goto(BASE + '/administracion?seccion=catalogos');
  const glosario = p.getByRole('button', { name: 'Glosario del dictado' });
  if (await glosario.count()) await glosario.click();

  const variantes = p.getByLabel(`Variantes de ${TERMINO}`);
  await variantes.waitFor({ timeout: 60000 });
  comprobar((await variantes.inputValue()).split(', ').includes(PALABRA), 'La corrección de 2 técnicos se aprendió sola como variante');
  const fila = variantes.locator('xpath=..');
  comprobar((await fila.getByText(/^Aprendido \d\d\/\d\d$/).count()) === 1, 'El término muestra la marca "Aprendido" con la fecha');
  comprobar((await p.getByLabel(`Categoría de ${TERMINO}`).inputValue()) === 'otro', 'Un término nuevo queda "Sin clasificar"');
  comprobar((await p.getByText(`«${PALABRA}»`).count()) === 0, 'No queda pendiente de aprobar');
  if (CAPTURAS) await fila.screenshot({ path: CAPTURAS + '/glosario_aprendido.png' });

  await b.close();
  console.log(fallos ? `\n${fallos} comprobaciones fallaron` : '\nTodo correcto');
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
