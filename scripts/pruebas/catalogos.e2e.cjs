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

  // Una sola lista: al elegir un catálogo no se ven Modelos de equipo ni Glosario.
  const menu = page.getByRole('navigation', { name: 'Catálogos' });
  await menu.getByRole('button', { name: 'Tipos de servicio' }).waitFor({ timeout: 30000 });
  await menu.getByRole('button', { name: 'Modos de servicio' }).click();
  await page.getByRole('heading', { name: 'Modos de servicio' }).waitFor({ timeout: 15000 });
  comprobar(
    (await page.getByLabel('Marca de Subli 1804').count()) === 0 && (await page.getByLabel('Término nuevo', { exact: true }).count()) === 0,
    'Al elegir un catálogo solo se ve ese catálogo',
  );

  // Modelos de equipo: se elige en la lista y se ve solo.
  await menu.getByRole('button', { name: 'Modelos de equipo' }).click();
  await page.getByLabel('Marca de Subli 1804').waitFor({ timeout: 30000 });
  comprobar((await page.getByLabel('Término nuevo', { exact: true }).count()) === 0, 'Modelos de equipo se ve solo, sin el glosario');
  await page.getByLabel('Marca de Subli 1804').fill('RP Tech');
  await page.getByLabel('Cabezal de Subli 1804').selectOption({ label: 'Epson i3200' });
  await page.getByLabel('N° de cabezales de Subli 1804').selectOption('4');
  const fila = page.getByLabel('Marca de Subli 1804').locator('xpath=..');
  await fila.getByRole('button', { name: 'Guardar' }).click();
  await page.getByText('Modelo guardado').first().waitFor({ timeout: 15000 });
  comprobar(true, 'Se guardan marca, cabezal y N° de cabezales de un modelo');

  // Glosario: se elige en la lista; descartar la corrección pendiente y agregar un término.
  await menu.getByRole('button', { name: 'Glosario del dictado' }).click();
  await page.getByLabel('Término nuevo', { exact: true }).waitFor({ timeout: 30000 });
  comprobar((await page.getByLabel('Marca de Subli 1804').count()) === 0, 'El glosario se ve solo, sin los modelos de equipo');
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
