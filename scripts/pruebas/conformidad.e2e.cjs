// Prueba de punta a punta de la página pública de conformidad (RPT-S4-T11).
// Requisitos: Supabase local con la migración de conformidad, la app en marcha
// y un token creado con crear_conformidad_remota.
// Uso: BASE=http://localhost:3000 TOKEN=<token> node scripts/pruebas/conformidad.e2e.cjs
// Opcional: FUNCIONES=http://127.0.0.1:8000 si la función "conformidad" corre
// aparte (por ejemplo con Deno) en lugar de en Supabase.
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3000';
const TOKEN = process.env.TOKEN;
const FUNCIONES = process.env.FUNCIONES;

let fallos = 0;
const comprobar = (cond, texto) => { console.log((cond ? 'OK   ' : 'FALLA') + ' ' + texto); if (!cond) fallos++; };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
  if (FUNCIONES) await page.route('**/functions/v1/conformidad', (ruta) => ruta.continue({ url: FUNCIONES }));

  await page.goto(`${BASE}/conformidad/${'0'.repeat(48)}`);
  await page.getByText('Enlace no válido').waitFor({ timeout: 30000 });
  comprobar(true, 'Un enlace falso muestra "Enlace no válido"');

  await page.goto(`${BASE}/conformidad/${TOKEN}`);
  await page.getByText('Conformidad del servicio').waitFor({ timeout: 30000 });
  comprobar(new URL(page.url()).pathname.startsWith('/conformidad/'), 'El cliente entra sin iniciar sesión');
  comprobar(await page.getByText('Procedimiento').isVisible(), 'Se ve el procedimiento del reporte');
  await page.screenshot({ path: (process.env.CAPTURAS || '/tmp') + '/conformidad-cliente.png', fullPage: true });

  await page.getByRole('button', { name: 'Firmar y dar conformidad' }).click();
  comprobar(await page.getByText('Escribe tu nombre, firma').isVisible(), 'Sin nombre ni firma no se envía');

  await page.locator('input:not([readonly])').last().fill('Lucía Ramos');
  const lienzo = page.locator('canvas').first();
  await lienzo.scrollIntoViewIfNeeded();
  const caja = await lienzo.boundingBox();
  await page.mouse.move(caja.x + 30, caja.y + 40);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(caja.x + 30 + i * 18, caja.y + 40 + (i % 2) * 40);
  await page.mouse.up();
  await page.getByRole('button', { name: 'Guardar firma' }).click();
  await page.getByRole('button', { name: 'Firmar y dar conformidad' }).click();
  await page.getByText('¡Gracias!').waitFor({ timeout: 60000 });
  comprobar(true, 'Al firmar se muestra el agradecimiento');

  await page.goto(`${BASE}/conformidad/${TOKEN}`);
  await page.getByText('Enlace no válido').waitFor({ timeout: 30000 });
  comprobar(true, 'El mismo enlace ya no sirve después de firmar');

  await browser.close();
  console.log(fallos ? `\n${fallos} comprobaciones fallaron` : '\nTodas las comprobaciones pasaron');
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.error('ERROR', e.message); process.exit(1); });
