// Prueba de punta a punta de la vigencia de roles (Administración > Usuarios y roles).
// Requisitos: Supabase local con los datos de prueba, con el rol de
// tecnico2@rptech.test vencido, y la app en marcha (npm run dev).
// Uso: node scripts/pruebas/roles-vigencia.e2e.cjs
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3000';
const CAPTURAS = process.env.CAPTURAS;
let fallos = 0;
const comprobar = (c, t) => { console.log((c ? 'OK   ' : 'FALLA') + ' ' + t); if (!c) fallos++; };

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto(BASE + '/login');
  await p.fill('#email', 'gerente@rptech.test');
  await p.fill('#password', 'Rptech2026!');
  await p.click('button[type=submit]');
  await p.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 60000 });
  await p.goto(BASE + '/administracion?seccion=usuarios');
  const fila = p.locator('tr:has-text("tecnico2@rptech.test")');
  await fila.waitFor({ timeout: 60000 });
  comprobar((await fila.locator('text=Sin rol vigente').count()) === 1, 'En la tabla, un usuario solo con roles vencidos dice "Sin rol vigente"');
  await fila.click();
  const panel = p.locator('[role=dialog]');
  await panel.locator('text=Vencido').first().waitFor();
  if (CAPTURAS) await p.screenshot({ path: CAPTURAS + '/roles_vencido.png' });
  comprobar((await panel.locator('button:has-text("Quitar")').count()) === 0, 'Un rol vencido no muestra "Quitar"');

  // Renovar sin fecha de fin.
  await panel.locator('button:has-text("Renovar")').click();
  comprobar(await panel.locator('text=Sin fecha de fin').first().isVisible(), 'Renovar propone "Sin fecha de fin"');
  await panel.locator('button:has-text("Renovar rol")').click();
  await p.waitForSelector('text=Rol renovado: sin fecha de fin', { timeout: 30000 });
  await panel.locator('li:has-text("Vigente")').first().waitFor({ timeout: 30000 });
  comprobar(await panel.locator('li:has-text("en adelante (sin fecha de fin)")').count() === 1, 'El rol renovado queda vigente sin fecha de fin');

  // Editar fechas: poner una fecha de fin con el calendario.
  await panel.locator('button:has-text("Editar fechas")').click();
  await panel.locator('li input[type=checkbox]').uncheck();
  await panel.locator('li button:has-text("Elige la fecha de fin")').click();
  // Elige el último día visible del calendario abierto (siempre es futuro o de hoy en adelante).
  const dias = p.locator('[data-selector-fecha="true"] .gap-0\\.5 button:not([disabled])');
  await dias.last().click();
  await panel.locator('button:has-text("Guardar fechas")').click();
  await p.waitForSelector('text=/Vigencia actualizada: hasta el/', { timeout: 30000 });
  comprobar(true, 'Se puede poner o ampliar la fecha de fin de un rol vigente');
  if (CAPTURAS) await p.screenshot({ path: CAPTURAS + '/roles_editado.png' });

  // Quitar un rol vigente que empezó antes de hoy: queda vencido (se conserva el historial).
  await panel.locator('li button:has-text("Quitar")').click();
  await p.waitForSelector('text=Rol quitado: dejó de aplicar desde hoy', { timeout: 30000 });
  await panel.locator('li:has-text("Vencido")').first().waitFor({ timeout: 30000 });
  comprobar(true, 'Quitar un rol vigente lo deja vencido y se ve al instante');

  // Asignar un rol nuevo: por defecto sin fecha de fin.
  await panel.locator('text=Elige un rol').click();
  await p.locator('[role=option]:has-text("Consulta"), [role=listbox] >> text=Consulta').first().click();
  await panel.locator('button[type=submit]:has-text("Asignar rol")').click();
  await p.waitForSelector('text=Rol asignado sin fecha de fin', { timeout: 30000 });
  comprobar(true, 'Asignar un rol nuevo sin fecha de fin funciona');
  if (CAPTURAS) await p.screenshot({ path: CAPTURAS + '/roles_final.png' });

  await b.close();
  console.log(fallos ? `\n${fallos} comprobaciones fallaron` : '\nTodas las comprobaciones pasaron');
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.error('ERROR', e.message); process.exit(1); });
