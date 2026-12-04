// Prueba de punta a punta del motivo de cada visita.
// Requisitos: Supabase local con los datos de prueba y un caso cuya visita 1
// quedó pendiente y no tiene visita 2 (CASO), y la app en marcha (npm run dev).
// Uso: CASO=<id> node scripts/pruebas/motivo-visita.e2e.cjs
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3000';
const CASO = process.env.CASO || 'dcea82e8-c1ae-41c9-b2f2-21b0ba290e2d';
const CAPTURAS = process.env.CAPTURAS;
let fallos = 0;
const comprobar = (c, t) => { console.log((c ? 'OK   ' : 'FALLA') + ' ' + t); if (!c) fallos++; };

async function entrar(b, email) {
  const p = await (await b.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
  await p.goto(BASE + '/login');
  await p.fill('#email', email);
  await p.fill('#password', 'Rptech2026!');
  await p.click('button[type=submit]');
  await p.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 60000 });
  return p;
}

(async () => {
  const b = await chromium.launch();
  const p = await entrar(b, 'coordinador@rptech.test');

  // 1. Nuevo caso: solo técnico, fecha y hora.
  await p.goto(BASE + '/casos/nuevo');
  await p.locator('#tecnico_visita').waitFor({ timeout: 60000 });
  const sobran = ['# de Reporte', 'Desarrollo del servicio', 'H.Ingreso', 'H. salida', 'N° Horas'];
  let hay = 0;
  for (const t of sobran) hay += await p.getByText(t, { exact: true }).count();
  comprobar(hay === 0 && (await p.locator('#fecha_visita, #hora_visita').count()) === 2, 'Nuevo caso solo pide técnico, fecha y hora');

  // 2. Programar la visita 2: el motivo propone lo pendiente de la visita 1.
  await p.goto(BASE + '/casos/' + CASO);
  await p.getByRole('button', { name: 'Programar visita' }).click();
  const motivo = p.getByLabel('Motivo de esta visita');
  await motivo.waitFor({ timeout: 30000 });
  comprobar((await motivo.inputValue()).startsWith('Se requiere: '), 'El motivo propone lo que quedó pendiente');
  await motivo.fill('Cambiar el cabezal Epson i3200 (llegó el repuesto)');
  await p.locator('button:has-text("Seleccionar fecha")').last().click();
  await p.locator('[data-selector-fecha="true"] .gap-0\\.5 button:not([disabled])').last().click();
  await p.locator('input[type=time]').fill('10:00');
  await p.locator('#tecnico_visita').click();
  await p.getByRole('option', { name: 'Tomás Técnico' }).click();
  await p.getByRole('button', { name: 'Programar', exact: true }).click();
  await p.getByText('Motivo: Cambiar el cabezal Epson i3200 (llegó el repuesto)').waitFor({ timeout: 30000 });
  comprobar(true, 'La visita 2 muestra su motivo en el avance');
  comprobar((await p.getByText('Motivo: Salen líneas en la impresión').count()) === 1, 'La visita 1 muestra la incidencia del caso');

  // 3. Ver reporte de la visita 1 (cerrada): formato de Nuevo caso, lleno, con PDF.
  await p.getByRole('button', { name: 'Ver reporte' }).last().click();
  const dlg = p.getByRole('dialog');
  await dlg.getByText('Desarrollo del servicio').waitFor({ timeout: 30000 });
  comprobar((await dlg.getByText('Incidencia', { exact: true }).count()) === 1 && (await dlg.getByText('H. Ingreso').count()) === 1,
    'Ver reporte muestra los datos del caso y lo que hizo el técnico');
  comprobar((await dlg.getByRole('button', { name: 'PDF' }).count()) === 1, 'Ver reporte tiene el botón PDF');
  if (CAPTURAS) await p.screenshot({ path: CAPTURAS + '/ver_reporte.png' });
  await dlg.getByRole('button', { name: 'Cerrar' }).last().click();

  // 4. El técnico ve a qué va.
  const t = await entrar(b, 'tecnico1@rptech.test');
  await t.goto(BASE + '/mis-servicios');
  await t.getByText('Motivo:').first().waitFor({ timeout: 60000 });
  await t.getByRole('radio', { name: /Próximos/ }).click();
  await t.waitForTimeout(800);
  comprobar((await t.getByText('Cambiar el cabezal Epson i3200 (llegó el repuesto)').count()) >= 1, 'El técnico ve el motivo de la visita');
  if (CAPTURAS) await t.screenshot({ path: CAPTURAS + '/tecnico_motivo.png' });

  await b.close();
  console.log(fallos ? `\n${fallos} comprobaciones fallaron` : '\nTodo correcto');
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.error(e.message); process.exit(1); });
