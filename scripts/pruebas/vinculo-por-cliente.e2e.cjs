// Prueba de punta a punta: al vincular un reporte histórico, el equipo y la sede
// se sugieren solo del cliente elegido.
// Requisitos: Supabase local con los datos de prueba del rubro y un reporte histórico
// vinculado a "DTF ANDINO S.A.C." con equipo_texto "DTF 400" (ese modelo es de otro
// cliente); la app en marcha.
// Uso: HISTORICO=<id> node scripts/pruebas/vinculo-por-cliente.e2e.cjs
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3000';
const ID = process.env.HISTORICO;
const CAPTURAS = process.env.CAPTURAS;
let fallos = 0;
const comprobar = (c, t) => { console.log((c ? 'OK   ' : 'FALLA') + ' ' + t); if (!c) fallos++; };

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } });
  await p.goto(BASE + '/login');
  await p.fill('#email', 'coordinador@rptech.test');
  await p.fill('#password', 'Rptech2026!');
  await p.click('button[type=submit]');
  await p.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 60000 });

  await p.goto(`${BASE}/historico/${ID}`);
  await p.getByText('Vincular con RP-TECH').waitFor({ timeout: 60000 });
  const equipo = p.locator('[data-vinculo="equipo"]');
  await equipo.getByRole('button', { name: /^Usar / }).waitFor({ timeout: 30000 });
  comprobar(/EJ-000[45]/.test(await equipo.getByRole('button', { name: /^Usar / }).innerText()), 'Propone con un clic un equipo del cliente');
  await equipo.getByRole('button', { name: 'Buscar otro' }).click();
  await equipo.locator('ul button').first().waitFor({ timeout: 30000 });
  const opciones = await equipo.locator('ul button').allTextContents();
  comprobar(opciones.length === 2 && opciones.every((t) => /EJ-0004|EJ-0005/.test(t)), 'Solo sugiere los equipos del cliente elegido');
  comprobar(opciones.every((t) => !/SN-1005/.test(t)), 'No sugiere el "DTF 400" de otro cliente aunque el papel diga eso');
  if (CAPTURAS) await p.screenshot({ path: CAPTURAS + '/vinculo_por_cliente.png' });

  // Al quitar el cliente, equipo y sede piden elegirlo primero.
  const cliente = p.locator('[data-vinculo="cliente"]');
  await cliente.getByRole('button', { name: 'Quitar' }).click();
  await p.getByText('Elige primero el cliente: se mostrarán solo sus equipos.').waitFor({ timeout: 10000 });
  comprobar(true, 'Sin cliente, el equipo pide elegirlo primero');

  await b.close();
  console.log(fallos ? `\n${fallos} comprobaciones fallaron` : '\nTodo correcto');
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.error(e.message); process.exit(1); });
