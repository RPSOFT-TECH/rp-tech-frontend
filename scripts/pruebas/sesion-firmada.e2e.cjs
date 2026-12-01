// Prueba de punta a punta de la sesión firmada por el servidor.
// Comprueba que ya no se puede entrar a pantallas de otro rol editando la
// cookie rptech_session.
// Requisitos: Supabase local con los datos de prueba, SESION_SECRETO en
// .env.local y la app en marcha (npm run dev).
// Uso: BASE=http://localhost:3000 node scripts/pruebas/sesion-firmada.e2e.cjs
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3000';
const host = new URL(BASE).hostname;

let fallos = 0;
function comprobar(cond, texto) {
  console.log((cond ? 'OK   ' : 'FALLA') + ' ' + texto);
  if (!cond) fallos++;
}

async function esperarApp() {
  for (let i = 0; i < 90; i++) {
    try { if ((await fetch(BASE + '/login')).ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error('La app no responde en ' + BASE);
}

async function ruta(page, destino) {
  await page.goto(BASE + destino);
  await page.waitForLoadState('networkidle');
  return new URL(page.url()).pathname;
}

(async () => {
  await esperarApp();
  const browser = await chromium.launch();

  // 1. Cookie inventada como antes (JSON con rol superadmin, sin firma).
  let ctx = await browser.newContext();
  const falsa = encodeURIComponent(JSON.stringify({
    usuario: { id: 'x', email: 'x@x', activo: true },
    empresa: { id: 'x', nombre: 'x', permisos_consulta: { casos: true, reportes: true, clientes: true } },
    rolesVigentes: ['superadmin'],
  }));
  await ctx.addCookies([{ name: 'rptech_session', value: falsa, domain: host, path: '/' }]);
  let page = await ctx.newPage();
  comprobar((await ruta(page, '/administracion')) === '/login', 'Una cookie inventada con rol superadmin no entra');
  await ctx.close();

  // 2. Login real como técnico.
  ctx = await browser.newContext();
  page = await ctx.newPage();
  await page.goto(BASE + '/login');
  await page.fill('#email', 'tecnico1@rptech.test');
  await page.fill('#password', 'Rptech2026!');
  await page.click('button[type=submit]');
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30000 });
  comprobar(true, 'El técnico inicia sesión y entra a ' + new URL(page.url()).pathname);

  const cookie = (await ctx.cookies()).find((c) => c.name === 'rptech_session');
  comprobar(cookie && cookie.httpOnly, 'La cookie de sesión es httpOnly');
  comprobar(!(await page.evaluate(() => document.cookie)).includes('rptech_session'), 'El JavaScript de la página no la ve');
  comprobar((await ruta(page, '/casos/nuevo')) !== '/casos/nuevo', 'El técnico no entra a Nuevo caso');

  // 3. El técnico edita su cookie para darse superadmin, conservando la firma.
  const [datos, firma] = cookie.value.split('.');
  const sesion = JSON.parse(Buffer.from(datos, 'base64url').toString('utf8'));
  sesion.rolesVigentes = ['superadmin'];
  const alterada = Buffer.from(JSON.stringify(sesion)).toString('base64url') + '.' + firma;
  await ctx.addCookies([{ name: 'rptech_session', value: alterada, domain: host, path: '/', httpOnly: true }]);
  comprobar((await ruta(page, '/administracion')) === '/login', 'Cambiar el rol dentro de la cookie invalida la sesión');

  // 4. Cerrar sesión borra la cookie.
  await ctx.addCookies([{ ...cookie }]);
  await page.goto(BASE + '/login?salida=1');
  await page.waitForLoadState('networkidle');
  comprobar(!(await ctx.cookies()).some((c) => c.name === 'rptech_session' && c.value), 'Al salir se borra la cookie');

  await browser.close();
  console.log(fallos ? `\n${fallos} comprobaciones fallaron` : '\nTodas las comprobaciones pasaron');
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.error('ERROR', e.message); process.exit(1); });
