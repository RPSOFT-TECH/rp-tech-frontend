// RPT-S4-T13 y T14: glosario del dictado (backend: vocabulario_dictado y
// registrar_dictado).

import { supabase } from './cliente';
import { palabras, type Correccion, type EntradaGlosario } from '../dictado/glosario';

let cache: { cargadoEn: number; entradas: EntradaGlosario[] } | null = null;
const VIGENCIA_MS = 10 * 60 * 1000;

/** Glosario y catálogos de la empresa (se reutiliza 10 minutos). Si falla, sin glosario. */
export async function cargarGlosario(): Promise<EntradaGlosario[]> {
  if (cache && Date.now() - cache.cargadoEn < VIGENCIA_MS) return cache.entradas;
  const { data, error } = await supabase().from('vocabulario_dictado').select('termino, variantes');
  if (error) return cache?.entradas ?? [];
  const entradas = (data ?? []) as EntradaGlosario[];
  cache = { cargadoEn: Date.now(), entradas };
  return entradas;
}

/** Registra el dictado insertado y lo que el técnico corrigió (para aprender). No bloquea si falla. */
export async function registrarDictado(textoFinal: string, correcciones: Correccion[], proveedor: string): Promise<void> {
  await supabase()
    .rpc('registrar_dictado', {
      p_palabras: palabras(textoFinal).length,
      p_correcciones: correcciones,
      p_proveedor: proveedor,
    })
    .then(
      () => undefined,
      () => undefined,
    );
}
