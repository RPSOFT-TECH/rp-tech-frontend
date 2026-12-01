// Prueba de punta a punta: el nombre del PDF ayuda a relacionar el histórico con el cliente.
// Requisitos: Supabase local con los datos de prueba del rubro y un reporte histórico
// importado con cliente_texto mal leído y datos_originales.nombre_archivo
// "ESTAMPADOS DEL NORTE_02.pdf"; la app en marcha.
// Uso: BASE=http://localhost:3000 HISTORICO=<id> node scripts/pruebas/historico-archivo.e2e.cjs
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3000';
const ID = process.env.HISTORICO;
let fallos = 0;
const comprobar = (cond, texto) => { console.log((cond ? 'OK   ' : 'FALLA') + ' ' + texto); if (!cond) fallos++; };

(async () => {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE + '/login')).ok) break; } catch {} await new Promise((r) => setTimeout(r, 2000)); }
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  await page.goto(BASE + '/login');
  await page.fill('#email', 'coordinador@rptech.test');
  await page.fill('#password', 'Rptech2026!');
  await page.click('button[type=submit]');
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30000 });

  await page.goto(`${BASE}/historico/${ID}`);
  await page.getByText('ESTAMPADOS DEL NORTE_02.pdf').first().waitFor({ timeout: 30000 });
  comprobar(true, 'El detalle muestra el nombre del archivo');
  comprobar(await page.getByText('En el archivo: «ESTAMPADOS DEL NORTE»').isVisible(), 'El vínculo muestra el cliente según el archivo');
  await page.getByRole('button', { name: /ESTAMPADOS DEL NORTE S\.A\.C\./ }).first().waitFor({ timeout: 15000 });
  comprobar(true, 'Sugiere el cliente correcto aunque la IA leyó "Estmpds Nrt"');

  await page.goto(`${BASE}/historico`);
  await page.waitForLoadState('networkidle');
  await page.getByPlaceholder(/Buscar/i).first().fill('NORTE_02');
  await page.waitForTimeout(800);
  comprobar(await page.getByText('007001').first().isVisible(), 'La lista encuentra el reporte por el nombre del archivo');

  await browser.close();
  console.log(fallos ? `\n${fallos} comprobaciones fallaron` : '\nTodas las comprobaciones pasaron');
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.error('ERROR', e.message); process.exit(1); });
