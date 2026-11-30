// Prueba de punta a punta de la pantalla de catálogos del Sprint 4 (Gerente).
// Requisitos: Supabase local con las migraciones del Sprint 4 y la app en marcha.
// Uso: BASE=http://localhost:3000 node scripts/pruebas/catalogos.e2e.cjs
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3000';
let fallos = 0;
const comprobar = (cond, texto) => { console.log((cond ? 'OK   ' : 'FALLA') + ' ' + texto); if (!cond) fallos++; };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  await page.goto(BASE + '/login');
  await page.fill('#email', 'gerente@rptech.test');
  await page.fill('#password', 'Rptech2026!');
  await page.click('button[type=submit]');
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30000 });
  await page.goto(BASE + '/administracion?seccion=catalogos');

  // Modelos de equipo: completar Subli 1804.
  await page.getByText('Modelos de equipo', { exact: true }).waitFor({ timeout: 30000 });
  await page.getByLabel('Marca de Subli 1804').fill('RP Tech');
  await page.getByLabel('Cabezal de Subli 1804').selectOption({ label: 'Epson i3200' });
  await page.getByLabel('N° de cabezales de Subli 1804').selectOption('4');
  const fila = page.getByLabel('Marca de Subli 1804').locator('xpath=..');
  await fila.getByRole('button', { name: 'Guardar' }).click();
  await page.getByText('Modelo guardado').first().waitFor({ timeout: 15000 });
  comprobar(true, 'Se guardan marca, cabezal y N° de cabezales de un modelo');

  // Glosario: descartar la corrección pendiente y agregar un término.
  const pendiente = page.getByText('Correcciones de los técnicos por revisar');
  if (await pendiente.isVisible()) {
    await page.getByRole('button', { name: 'Descartar' }).first().click();
    await page.getByText('Corrección descartada').first().waitFor({ timeout: 15000 });
    comprobar(true, 'Se descarta una corrección del dictado');
  } else {
    console.log('(sin correcciones por revisar: se omite ese paso)');
  }
  await page.getByLabel('Término nuevo', { exact: true }).fill('flushing');
  await page.getByLabel('Variantes del término nuevo').fill('flashing, flusing');
  await page.getByLabel('Categoría del término nuevo').selectOption('accion');
  await page.getByRole('button', { name: 'Agregar' }).last().click();
  await page.getByText('Término agregado').first().waitFor({ timeout: 15000 });
  comprobar(await page.getByLabel('Variantes de flushing').inputValue() === 'flashing, flusing', 'Se agrega un término con sus variantes');

  await page.screenshot({ path: (process.env.CAPTURAS || '/tmp') + '/catalogos.png', fullPage: true });
  await browser.close();
  console.log(fallos ? `\n${fallos} comprobaciones fallaron` : '\nTodas las comprobaciones pasaron');
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.error('ERROR', e.message); process.exit(1); });
