// Prueba de punta a punta del dictado con glosario (RPT-S4-T12 a T14).
// Simula el reconocimiento de voz del navegador (Chromium sin pantalla no
// tiene micrófono): "dice" una frase con términos mal reconocidos.
// Requisitos: Supabase local con la migración del glosario, la app en marcha y
// un caso en atención del técnico tecnico1@rptech.test.
// Uso: BASE=http://localhost:3000 CASO=<id del caso> node scripts/pruebas/dictado.e2e.cjs
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3000';
const CASO = process.env.CASO;
const FRASE = 'se cambió el guaiper y se limpió el dumper';

let fallos = 0;
const comprobar = (cond, texto) => { console.log((cond ? 'OK   ' : 'FALLA') + ' ' + texto); if (!cond) fallos++; };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
  // Reconocimiento de voz falso: al empezar, devuelve la frase.
  await page.addInitScript((frase) => {
    class ReconocimientoFalso {
      start() {
        setTimeout(() => this.onstart?.(), 10);
        setTimeout(() => this.onresult?.({ results: [[{ transcript: frase }]] }), 50);
        setTimeout(() => this.onend?.(), 80);
      }
    }
    window.SpeechRecognition = ReconocimientoFalso;
    window.webkitSpeechRecognition = ReconocimientoFalso;
  }, FRASE);

  await page.goto(BASE + '/login');
  await page.fill('#email', 'tecnico1@rptech.test');
  await page.fill('#password', 'Rptech2026!');
  await page.click('button[type=submit]');
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30000 });

  await page.goto(`${BASE}/mis-servicios/${CASO}/reporte`);
  await page.getByRole('button', { name: 'Paso 2: Trabajo realizado' }).click();
  await page.getByRole('button', { name: /Dictar/ }).first().click();

  const ventana = page.getByRole('dialog');
  await ventana.getByText('Revisa el dictado').waitFor({ timeout: 15000 });
  const propuesto = await ventana.getByLabel('Texto dictado').inputValue();
  comprobar(propuesto === 'se cambió el wiper y se limpió el damper', `El glosario corrige el dictado: "${propuesto}"`);

  // El técnico corrige una palabra más a mano antes de insertar.
  await ventana.getByLabel('Texto dictado').fill('se cambió el wiper y se limpió el encoder');
  await ventana.getByRole('button', { name: 'Insertar' }).click();
  await ventana.waitFor({ state: 'hidden' });
  const procedimiento = await page.locator('textarea').first().inputValue();
  comprobar(procedimiento.includes('se cambió el wiper y se limpió el encoder'), 'El texto revisado se inserta en el procedimiento');

  const boton = await page.getByRole('button', { name: /Dictar/ }).first().boundingBox();
  comprobar(boton && boton.height >= 44, `El botón Dictar mide al menos 44 px (${Math.round(boton?.height ?? 0)} px)`);

  await browser.close();
  console.log(fallos ? `\n${fallos} comprobaciones fallaron` : '\nTodas las comprobaciones pasaron');
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.error('ERROR', e.message); process.exit(1); });
