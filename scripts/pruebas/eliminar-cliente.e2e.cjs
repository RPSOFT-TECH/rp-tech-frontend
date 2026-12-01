// Prueba de punta a punta: eliminar clientes desde Administración.
// Requisitos: Supabase local con los datos de prueba y la app en marcha (npm run dev).
// Uso: node scripts/pruebas/eliminar-cliente.e2e.cjs
const { chromium } = require('playwright');
let fallos = 0;
const comprobar = (c, t) => { console.log((c ? 'OK   ' : 'FALLA') + ' ' + t); if (!c) fallos++; };
async function entrar(b, email) {
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  await p.goto('http://localhost:3000/login');
  await p.fill('#email', email); await p.fill('#password', 'Rptech2026!');
  await p.click('button[type=submit]');
  await p.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 60000 });
  return p;
}
(async () => {
  const b = await chromium.launch();
  // Coordinador: puede editar pero no ve Eliminar
  let p = await entrar(b, 'coordinador@rptech.test');
  await p.goto('http://localhost:3000/administracion?seccion=clientes');
  await p.locator('ul li button').first().click();
  await p.waitForSelector('text=Editar datos');
  comprobar(await p.locator('button:has-text("Eliminar")').count() === 0, 'El Coordinador no ve el botón Eliminar');
  await p.close();
  // Gerente: crea un cliente y lo elimina
  p = await entrar(b, 'gerente@rptech.test');
  await p.goto('http://localhost:3000/administracion?seccion=clientes');
  await p.click('button[aria-label="Nuevo cliente"]');
  await p.fill('#razon', 'ZZ CLIENTE PARA BORRAR');
  await p.click('button:has-text("Guardar")');
  await p.waitForSelector('h2:has-text("ZZ CLIENTE PARA BORRAR")', { timeout: 30000 });
  comprobar(true, 'Se crea el cliente');
  await p.click('button:has-text("Eliminar")');
  await p.click('button:has-text("Eliminar cliente")');
  await p.waitForSelector('text=Cliente eliminado', { timeout: 30000 });
  await p.waitForTimeout(800);
  comprobar(await p.locator('text=ZZ CLIENTE PARA BORRAR').count() === 0, 'Se elimina y desaparece de la lista');
  // Un cliente con casos no se elimina
  await p.locator('ul li button').first().click();
  await p.waitForSelector('text=Editar datos');
  const nombre = await p.locator('h2').first().innerText();
  await p.click('button:has-text("Eliminar")');
  await p.click('button:has-text("Eliminar cliente")');
  await p.waitForSelector('text=no se puede eliminar', { timeout: 30000 });
  comprobar(true, `Un cliente con casos (${nombre}) no se elimina y se explica por qué`);
  await b.close();
  console.log(fallos ? `${fallos} fallaron` : 'Todas pasaron');
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.error('ERROR', e.message); process.exit(1); });
