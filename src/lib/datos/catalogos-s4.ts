// RPT-S4-T02, T03 y T13: catálogos del Sprint 4 que tienen más que un nombre.
// Modelos de equipo (línea, marca, cabezal y N° de cabezales) y glosario del
// dictado (término, variantes y categoría), más la revisión de correcciones.
// Solo el Gerente y el Superadministrador escriben (políticas RLS).

import { supabase } from './cliente';
import { fallo, mensaje, ok } from './base';
import { empresa_actual } from './admin';
import type { Resultado } from '../datos-simulados/types';

/** RPT-S7-T03: una máquina puede tener de 1 a 8 cabezales. */
export const CANTIDADES_CABEZAL = [1, 2, 3, 4, 5, 6, 7, 8] as const;
export const CATEGORIAS_GLOSARIO = ['repuesto', 'parte', 'cabezal', 'software', 'falla', 'accion', 'otro'] as const;
export type CategoriaGlosario = (typeof CATEGORIAS_GLOSARIO)[number];

export interface ModeloEquipo {
  id: string;
  linea_id: string;
  marca: string | null;
  modelo: string;
  modelo_cabezal_id: string | null;
  cabezal_cantidad: number | null;
  activo: boolean;
}

export interface TerminoGlosario {
  id: string;
  termino: string;
  variantes: string[];
  categoria: CategoriaGlosario;
  activo: boolean;
  /** Cuándo lo aprendió solo de las correcciones de los técnicos (null: cargado o escrito a mano). */
  aprendido_en: string | null;
}

export interface CorreccionFrecuente {
  dictado: string;
  corregido: string;
  veces: number;
}

export interface Opcion {
  id: string;
  nombre: string;
}

async function opciones(tabla: 'lineas_maquina' | 'modelos_cabezal'): Promise<Opcion[]> {
  const { data } = await supabase().from(tabla).select('id, nombre').eq('empresa_id', empresa_actual() ?? '').eq('activo', true).order('orden');
  return (data ?? []) as Opcion[];
}
export const lineasMaquina = () => opciones('lineas_maquina');
export const modelosCabezal = () => opciones('modelos_cabezal');

export async function listarModelosEquipo(): Promise<ModeloEquipo[]> {
  const { data } = await supabase()
    .from('modelos_equipo')
    .select('id, linea_id, marca, modelo, modelo_cabezal_id, cabezal_cantidad, activo')
    .eq('empresa_id', empresa_actual() ?? '')
    .order('orden')
    .order('modelo');
  return (data ?? []) as ModeloEquipo[];
}

export async function guardarModeloEquipo(
  datos: Omit<ModeloEquipo, 'id' | 'activo'> & { id?: string; activo?: boolean },
): Promise<Resultado<true>> {
  if (!datos.modelo.trim()) return fallo('Ingresa el modelo.');
  const fila = {
    linea_id: datos.linea_id,
    marca: datos.marca?.trim() || null,
    modelo: datos.modelo.trim(),
    modelo_cabezal_id: datos.modelo_cabezal_id || null,
    cabezal_cantidad: datos.cabezal_cantidad || null,
    activo: datos.activo ?? true,
  };
  const sb = supabase();
  const { error } = datos.id
    ? await sb.from('modelos_equipo').update(fila).eq('id', datos.id)
    : await sb.from('modelos_equipo').insert({ ...fila, empresa_id: empresa_actual() });
  return error ? fallo(mensaje(error)) : ok(true);
}

export async function listarGlosario(): Promise<TerminoGlosario[]> {
  const { data } = await supabase()
    .from('glosario')
    .select('id, termino, variantes, categoria, activo, aprendido_en')
    .eq('empresa_id', empresa_actual() ?? '')
    .order('termino');
  return (data ?? []) as TerminoGlosario[];
}

/** Variantes escritas separadas por coma, sin vacías ni repetidas. */
export function variantesDesdeTexto(texto: string): string[] {
  return [...new Set(texto.split(',').map((v) => v.trim().toLowerCase()).filter(Boolean))];
}

export async function guardarTermino(
  datos: { id?: string; termino: string; variantes: string[]; categoria: CategoriaGlosario; activo?: boolean },
): Promise<Resultado<true>> {
  if (!datos.termino.trim()) return fallo('Ingresa el término.');
  const fila = { termino: datos.termino.trim(), variantes: datos.variantes, categoria: datos.categoria, activo: datos.activo ?? true };
  const sb = supabase();
  const { error } = datos.id
    ? await sb.from('glosario').update(fila).eq('id', datos.id)
    : await sb.from('glosario').insert({ ...fila, empresa_id: empresa_actual() });
  return error ? fallo(mensaje(error)) : ok(true);
}

export async function correccionesFrecuentes(): Promise<CorreccionFrecuente[]> {
  const { data } = await supabase()
    .from('correcciones_frecuentes')
    .select('dictado, corregido, veces')
    .eq('empresa_id', empresa_actual() ?? '')
    .order('veces', { ascending: false })
    .limit(50);
  return (data ?? []) as CorreccionFrecuente[];
}

export async function aprobarCorreccion(c: CorreccionFrecuente, categoria: CategoriaGlosario): Promise<Resultado<true>> {
  const { error } = await supabase().rpc('aprobar_correccion', { p_dictado: c.dictado, p_corregido: c.corregido, p_categoria: categoria });
  return error ? fallo(mensaje(error)) : ok(true);
}

export async function rechazarCorreccion(c: CorreccionFrecuente): Promise<Resultado<true>> {
  const { error } = await supabase().rpc('rechazar_correccion', { p_dictado: c.dictado, p_corregido: c.corregido });
  return error ? fallo(mensaje(error)) : ok(true);
}
