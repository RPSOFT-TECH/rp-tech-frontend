// Prueba de punta a punta del cambio de contraseña obligatorio (RPT-S3-T09).
const { chromium } = require('playwright');
// Requisitos: Supabase local con la migración 20261130110000_cambio_clave del backend,
// la app en marcha (npm run dev) y el perfil de prueba marcado:
//   update public.perfiles set debe_cambiar_clave = true where email = 'coordinador@rptech.test';
// Uso: BASE=http://localhost:3000 node scripts/pruebas/cambiar-clave.e2e.cjs
const BASE = process.env.BASE || 'http://localhost:3000';
const OUT = process.env.CAPTURAS || '/tmp';

(async () => {
  for (let i = 0; i < 90; i++) {
    try { const r = await fetch(BASE + '/login'); if (r.ok) break; } catch {}
    await new Promise((r) => setTimeout(r, 2000));
  }
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const pasos = [];
  const paso = (t) => { pasos.push(t); console.log(t); };

  await page.goto(BASE + '/login');
  // (las credenciales se quitan en otra rama)
  await page.fill('#email', 'coordinador@rptech.test');
  await page.fill('#password', 'Rptech2026!');
  await page.click('button[type=submit]');
  await page.waitForURL('**/cambiar-clave', { timeout: 30000 });
  paso('tras el login va a: ' + new URL(page.url()).pathname);
  await page.screenshot({ path: OUT + '/cambiar-clave.png' });

  // Intentar saltarse el cambio yendo directo a /casos.
  await page.goto(BASE + '/casos');
  await page.waitForLoadState('networkidle');
  paso('ir a /casos sin cambiarla lleva a: ' + new URL(page.url()).pathname);

  // Validaciones de la pantalla.
  await page.fill('#clave-nueva', 'corta');
  await page.fill('#clave-repetida', 'corta');
  await page.click('button[type=submit]');
  paso('clave corta: ' + (await page.locator('form [role=alert]').innerText()));
  await page.fill('#clave-nueva', 'NuevaClave2026');
  await page.fill('#clave-repetida', 'OtraClave2026');
  await page.click('button[type=submit]');
  paso('no coinciden: ' + (await page.locator('form [role=alert]').innerText()));

  // Cambio correcto.
  await page.fill('#clave-nueva', 'NuevaClave2026');
  await page.fill('#clave-repetida', 'NuevaClave2026');
  await page.click('button[type=submit]');
  await page.waitForURL((u) => !u.pathname.startsWith('/cambiar-clave'), { timeout: 30000 });
  paso('después de cambiarla va a: ' + new URL(page.url()).pathname);
  await page.goto(BASE + '/casos');
  await page.waitForLoadState('networkidle');
  paso('ahora /casos abre: ' + new URL(page.url()).pathname);

  await browser.close();
})().catch((e) => { console.error('FALLO', e.message); process.exit(1); });
