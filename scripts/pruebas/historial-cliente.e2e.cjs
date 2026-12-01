// Prueba de punta a punta del historial del cliente y del histórico:
// - Historial del cliente en dos pestañas, con búsqueda por número.
// - El detalle vuelve a donde se entró (ficha del cliente o lista filtrada).
// - El escaneo no se firma al abrir el detalle, solo al pedirlo, y se reutiliza.
// - La lista de clientes se desplaza por dentro.
// Requisitos: Supabase local con datos de prueba y reportes en papel vinculados
// a ACABADOS PREMIUM S.A.C.; la app en marcha (npm run dev).
// Uso: CLIENTE=<id> node scripts/pruebas/historial-cliente.e2e.cjs
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3000';
const CLIENTE = process.env.CLIENTE;
const CAPTURAS = process.env.CAPTURAS;
let fallos = 0;
const comprobar = (c, t) => { console.log((c ? 'OK   ' : 'FALLA') + ' ' + t); if (!c) fallos++; };

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  let firmas = 0;
  p.on('request', (r) => { if (r.method() === 'POST' && r.url().includes('/storage/v1/object/sign/')) firmas++; });
  await p.goto(BASE + '/login');
  await p.fill('#email', 'gerente@rptech.test');
  await p.fill('#password', 'Rptech2026!');
  await p.click('button[type=submit]');
  await p.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 60000 });

  // Lista de clientes con desplazamiento interno.
  await p.goto(`${BASE}/administracion?seccion=clientes&cliente=${CLIENTE}`);
  await p.waitForSelector('text=Editar datos', { timeout: 60000 });
  const lista = await p.locator('section:has(input[placeholder="Razón social o RUC"])').boundingBox();
  comprobar(lista && lista.height < 900, `La lista de clientes no pasa del alto de la pantalla (${Math.round(lista?.height ?? 0)} px)`);

  // Historial en dos pestañas.
  await p.click('[role=tab]:has-text("Historial")');
  await p.waitForSelector('[role=tab]:has-text("Servicios")');
  if (CAPTURAS) await p.screenshot({ path: CAPTURAS + '/hist_servicios.png' });
  await p.click('[role=tab]:has-text("Reportes en papel")');
  await p.waitForSelector('text=Mostrando');
  if (CAPTURAS) await p.screenshot({ path: CAPTURAS + '/hist_papel.png' });
  comprobar((await p.locator('text=/1–8/').count()) > 0, 'El papel se pagina de 8 en 8');
  await p.fill('input[placeholder^="Buscar N° de talonario"]', '000905');
  await p.waitForTimeout(300);
  comprobar((await p.locator('ul li:has-text("000905")').count()) === 1, 'Buscar un talonario deja solo ese reporte');

  // El detalle vuelve a la ficha del cliente.
  await p.click('ul li:has-text("000905") button');
  await p.waitForSelector('text=Informe del técnico');
  comprobar(firmas === 0, 'Abrir el detalle no pide el enlace del escaneo');
  if (CAPTURAS) await p.screenshot({ path: CAPTURAS + '/hist_detalle.png', fullPage: true });
  await p.click('summary:has-text("Escaneo del papel")');
  await p.waitForTimeout(1500);
  comprobar(firmas === 1, 'Al abrir el escaneo se pide el enlace una vez');
  await p.click('a:has-text("ACABADOS PREMIUM")');
  await p.waitForURL((u) => u.pathname === '/administracion' && u.search.includes(CLIENTE), { timeout: 30000 });
  comprobar(true, 'El botón de volver lleva a la ficha del cliente');

  // Volver a abrir el mismo escaneo reutiliza el enlace.
  await p.goto(p.url());
  await p.click('[role=tab]:has-text("Historial")');
  await p.click('[role=tab]:has-text("Reportes en papel")');
  await p.fill('input[placeholder^="Buscar N° de talonario"]', '000905');
  await p.waitForTimeout(300);
  await p.click('ul li:has-text("000905") button');
  await p.waitForSelector('text=Informe del técnico');
  await p.click('summary:has-text("Escaneo del papel")');
  await p.waitForTimeout(1500);
  comprobar(firmas === 1, 'Volver a abrir el escaneo reutiliza el enlace (no se pide otro)');

  // Histórico filtrado por cliente: al volver del detalle conserva el filtro.
  await p.goto(`${BASE}/historico?cliente_id=${CLIENTE}`);
  await p.waitForSelector('text=Mostrando solo los reportes de un cliente');
  await p.locator('tbody tr').first().click();
  await p.waitForSelector('text=Informe del técnico');
  await p.click('a[href^="/historico?"]');
  await p.waitForURL((u) => u.pathname === '/historico', { timeout: 30000 });
  comprobar(new URL(p.url()).searchParams.get('cliente_id') === CLIENTE, 'Al volver del detalle se conserva el filtro del cliente');

  await b.close();
  console.log(fallos ? `\n${fallos} comprobaciones fallaron` : '\nTodas las comprobaciones pasaron');
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.error('ERROR', e.message); process.exit(1); });
