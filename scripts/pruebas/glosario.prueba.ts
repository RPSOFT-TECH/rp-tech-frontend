// Pruebas de las funciones del glosario. Uso: npx tsx scripts/pruebas/glosario.prueba.ts
import { aplicarGlosario, extraerCorrecciones, palabras } from '../../src/lib/dictado/glosario';

const glosario = [
  { termino: 'wiper', variantes: ['guaiper', 'waiper'] },
  { termino: 'damper', variantes: ['dámper', 'dumper'] },
  { termino: 'capping station', variantes: ['capin station'] },
  { termino: 'i3200', variantes: ['i tres mil doscientos'] },
];
let fallos = 0;
function igual(real: unknown, esperado: unknown, texto: string) {
  const ok = JSON.stringify(real) === JSON.stringify(esperado);
  console.log((ok ? 'OK    ' : 'FALLA ') + texto + (ok ? '' : `\n      esperado ${JSON.stringify(esperado)}\n      real     ${JSON.stringify(real)}`));
  if (!ok) fallos++;
}

igual(aplicarGlosario('Se cambió el Guaiper y el DAMPER', glosario), 'Se cambió el wiper y el damper', 'Variante sin distinguir mayúsculas ni tildes');
igual(aplicarGlosario('se limpió el dumper.', glosario), 'se limpió el damper.', 'Respeta la puntuación');
igual(aplicarGlosario('cambio de dámper', glosario), 'cambio de damper', 'Variante con tilde');
igual(aplicarGlosario('limpieza de la capin station', glosario), 'limpieza de la capping station', 'Variante de varias palabras');
igual(aplicarGlosario('cabezal i tres mil doscientos', glosario), 'cabezal i3200', 'Números dictados');
igual(aplicarGlosario('el dumperito sigue', glosario), 'el dumperito sigue', 'Solo palabras completas');
igual(aplicarGlosario('', glosario), '', 'Texto vacío');
igual(palabras('Hola, mundo.  ¿bien?'), ['Hola', 'mundo', 'bien'], 'Separa palabras sin puntuación');
igual(extraerCorrecciones('se cambió el guayper dañado', 'se cambió el wiper dañado'), [{ dictado: 'guayper', corregido: 'wiper' }], 'Detecta una palabra corregida');
igual(extraerCorrecciones('limpie el carro', 'Limpié el carro.'), [], 'Tildes, mayúsculas y puntuación no cuentan');
igual(extraerCorrecciones('cambio de carrich bord', 'cambio de carriage board'), [{ dictado: 'carrich bord', corregido: 'carriage board' }], 'Corrección de dos palabras');
igual(extraerCorrecciones('a b c d e f', 'x y z w v u'), [], 'Reescribir toda la frase no se toma como corrección');

console.log(fallos ? `\n${fallos} fallaron` : '\nTodas pasaron');
process.exit(fallos ? 1 : 0);
