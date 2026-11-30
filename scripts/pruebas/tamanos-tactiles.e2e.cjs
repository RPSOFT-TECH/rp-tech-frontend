// RPT-S4: lista los controles de los 3 pasos del reporte que miden menos de 44 px
// en un celular de 360 px. Uso: BASE=http://localhost:3000 CASO=<caso en atención de tecnico1> node scripts/pruebas/tamanos-tactiles.e2e.cjs
const { chromium } = require('playwright');
const BASE = process.env.BASE, CASO = process.env.CASO;
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
  await page.goto(BASE + '/login');
  await page.fill('#email', 'tecnico1@rptech.test'); await page.fill('#password', 'Rptech2026!');
  await page.click('button[type=submit]'); await page.waitForURL((u) => !u.pathname.startsWith('/login'));
  await page.goto(`${BASE}/mis-servicios/${CASO}/reporte`);
  await page.getByRole('button', { name: 'Paso 1: Llegada y revisión' }).waitFor();
  for (const n of [1, 2, 3]) {
    await page.getByRole('button', { name: new RegExp(`^Paso ${n}:`) }).click();
    await page.waitForTimeout(600);
    const chicos = await page.evaluate(() => {
      const sel = 'main button, main input:not([type=hidden]):not([type=file]), main select, main textarea, main [role=radio], main [role=combobox], main [role=checkbox], nav button';
      return [...document.querySelectorAll(sel)].filter((e) => {
        const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < 44;
      }).map((e) => `${e.tagName.toLowerCase()}${e.getAttribute('role') ? '[' + e.getAttribute('role') + ']' : ''} ${Math.round(e.getBoundingClientRect().height)}px "${(e.getAttribute('aria-label') || e.textContent || e.getAttribute('placeholder') || '').trim().slice(0, 30)}" .${(e.className.baseVal ?? e.className).toString().split(' ').filter((c) => /^(h|min-h|size)-/.test(c)).join('.')}`);
    });
    console.log(`== Paso ${n}: ${chicos.length} controles < 44px`); chicos.forEach((c) => console.log('  ' + c));
  }
  await browser.close();
})();
