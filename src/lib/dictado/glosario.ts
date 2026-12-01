// RPT-S4-T13 y T14: corrección del texto dictado con el glosario técnico y
// detección de las palabras que el técnico corrige a mano.
// Funciones puras (sin red): se prueban con scripts/pruebas/glosario.prueba.ts.

export interface EntradaGlosario {
  termino: string;
  variantes: string[];
}

export interface Correccion {
  dictado: string;
  corregido: string;
}

/** Quita tildes y pasa a minúsculas conservando la longitud (un carácter por carácter). */
function plano(texto: string): string {
  return Array.from(texto, (c) => (c.normalize('NFD')[0] ?? c).toLowerCase()).join('');
}

function escapar(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Cambia cada variante del glosario por su término ("guaiper" -> "wiper").
 * No distingue tildes ni mayúsculas y solo reemplaza palabras completas.
 * Las variantes más largas van primero ("capin station" antes que "capin").
 */
export function aplicarGlosario(texto: string, entradas: EntradaGlosario[]): string {
  const reglas = entradas
    .flatMap((e) => e.variantes.map((v) => ({ variante: plano(v.trim()), termino: e.termino })))
    .filter((r) => r.variante.length > 1)
    .sort((a, b) => b.variante.length - a.variante.length);
  if (!reglas.length || !texto) return texto;

  const base = plano(texto);
  const ocupado = new Array<boolean>(texto.length).fill(false);
  const cambios: { desde: number; hasta: number; por: string }[] = [];
  for (const { variante, termino } of reglas) {
    const patron = new RegExp(`(?<![\\p{L}\\p{N}])${escapar(variante)}(?![\\p{L}\\p{N}])`, 'gu');
    for (const m of base.matchAll(patron)) {
      const desde = m.index ?? 0;
      const hasta = desde + m[0].length;
      if (ocupado.slice(desde, hasta).some(Boolean)) continue;
      ocupado.fill(true, desde, hasta);
      cambios.push({ desde, hasta, por: termino });
    }
  }
  cambios.sort((a, b) => b.desde - a.desde);
  let resultado = texto;
  for (const c of cambios) resultado = resultado.slice(0, c.desde) + c.por + resultado.slice(c.hasta);
  return resultado;
}

/** Palabras de un texto, sin signos de puntuación en los extremos. */
export function palabras(texto: string): string[] {
  return texto
    .split(/\s+/)
    .map((p) => p.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
    .filter(Boolean);
}

/** Máximo de palabras de una corrección: más que eso es reescribir la frase, no corregir una palabra. */
const MAX_PALABRAS_CORRECCION = 4;

/**
 * Compara el texto que propuso el dictado con el que dejó el técnico y
 * devuelve los cambios palabra a palabra ("guayper" -> "wiper").
 */
export function extraerCorrecciones(propuesto: string, final: string): Correccion[] {
  const a = palabras(propuesto);
  const b = palabras(final);
  const na = a.map(plano);
  const nb = b.map(plano);
  // Subsecuencia común más larga, para alinear las palabras que no cambiaron.
  const lcs: number[][] = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lcs[i][j] = na[i] === nb[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const salida: Correccion[] = [];
  let i = 0;
  let j = 0;
  let quitadas: string[] = [];
  let puestas: string[] = [];
  const cerrar = () => {
    if (quitadas.length && puestas.length && quitadas.length <= MAX_PALABRAS_CORRECCION && puestas.length <= MAX_PALABRAS_CORRECCION) {
      salida.push({ dictado: quitadas.join(' '), corregido: puestas.join(' ') });
    }
    quitadas = [];
    puestas = [];
  };
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && na[i] === nb[j]) {
      cerrar();
      i++;
      j++;
    } else if (j < b.length && (i === a.length || lcs[i][j + 1] >= lcs[i + 1][j])) {
      puestas.push(b[j++]);
    } else {
      quitadas.push(a[i++]);
    }
  }
  cerrar();
  return salida;
}
