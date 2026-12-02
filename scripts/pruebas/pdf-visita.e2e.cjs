// Prueba de punta a punta del botón "PDF" de cada visita en el detalle del caso.
// Requisitos: Supabase local con los datos de prueba, las funciones en marcha
// (supabase functions serve) y la app (npm run dev).
// Uso: node scripts/pruebas/pdf-visita.e2e.cjs
//      FUNCIONES=http://localhost:8000 node scripts/pruebas/pdf-visita.e2e.cjs  (función servida con deno run)
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3000';
const CAPTURAS = process.env.CAPTURAS;
const CASO_CERRADO = process.env.CASO_CERRADO || 'd94a3d09-c010-4f21-a5ae-2c59c1d1249b'; // OS-2026-00005
const CASO_ABIERTO = process.env.CASO_ABIERTO || '481a3e33-c8bc-48b5-8b67-35fffe50a20f'; // OS-2026-00009
let fallos = 0;
const comprobar = (c, t) => { console.log((c ? 'OK   ' : 'FALLA') + ' ' + t); if (!c) fallos++; };

async function entrar(b, email) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  // FUNCIONES: si la función corre aparte (deno run en el puerto 8000), las llamadas se desvían ahí.
  if (process.env.FUNCIONES) {
    await ctx.route('**/functions/v1/reporte-pdf', (ruta) => ruta.continue({ url: process.env.FUNCIONES }));
  }
  const p = await ctx.newPage();
  await p.goto(BASE + '/login');
  await p.fill('#email', email);
  await p.fill('#password', 'Rptech2026!');
  await p.click('button[type=submit]');
  await p.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 60000 });
  return { ctx, p };
}

async function abrirPdf(ctx, p) {
  const llamadas = [];
  p.on('request', (r) => { if (r.url().includes('/functions/v1/reporte-pdf')) llamadas.push(r); });
  // Chromium sin pantalla descarga el PDF en vez de mostrarlo: basta con ver que la pestaña nueva pide el archivo firmado.
  const [peticion] = await Promise.all([
    ctx.waitForEvent('request', { predicate: (r) => r.url().includes('/storage/v1/object/sign/'), timeout: 90000 }),
    p.locator('button:has-text("PDF")').first().click(),
  ]);
  const url = peticion.url();
  const respuesta = await peticion.response().catch(() => null);
  if (respuesta) comprobar(respuesta.status() === 200, 'El enlace firmado del PDF responde 200');
  for (const pg of ctx.pages()) if (pg !== p) await pg.close();
  return { url, generado: llamadas.length > 0 };
}

(async () => {
  const b = await chromium.launch();
  const { ctx, p } = await entrar(b, 'coordinador@rptech.test');

  await p.goto(BASE + '/casos/' + CASO_CERRADO);
  await p.locator('text=Ver reporte').first().waitFor({ timeout: 60000 });
  const fila = p.locator('li:has-text("Visita 1")').first();
  comprobar((await fila.locator('button:has-text("PDF")').count()) === 1, 'Una visita cerrada muestra "PDF" junto a "Ver reporte"');
  if (CAPTURAS) await p.screenshot({ path: CAPTURAS + '/pdf_visita_boton.png' });

  const primera = await abrirPdf(ctx, p);
  comprobar(primera.generado && /\.pdf/.test(primera.url), 'Sin PDF guardado: lo genera y lo abre en otra pestaña');

  await p.reload();
  await p.locator('text=Ver reporte').first().waitFor({ timeout: 60000 });
  const segunda = await abrirPdf(ctx, p);
  comprobar(!segunda.generado && /\.pdf/.test(segunda.url), 'Con PDF guardado: lo abre sin volver a generarlo');

  await p.goto(BASE + '/casos/' + CASO_ABIERTO);
  await p.locator('text=Ver reporte').first().waitFor({ timeout: 60000 });
  comprobar((await p.locator('button:has-text("PDF")').count()) === 0, 'Una visita sin cerrar no muestra "PDF"');
  await ctx.close();

  await b.close();
  console.log(fallos ? `\n${fallos} comprobaciones fallaron` : '\nTodo correcto');
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
