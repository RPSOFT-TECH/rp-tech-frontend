// Datos de la vista previa de la TV. Lee lo mismo que la TV de SIMON
// (rptechScreenApi.ts, announcementsApi.ts y SlideRenderer.tsx de simon-front)
// y lo entrega en los tipos que esperan las diapositivas copiadas.

import { supabase } from '@/lib/datos/cliente';
import { mensaje } from '@/lib/datos/base';
import {
  DEFAULT_VIEWS_CONFIG,
  type ActivityLogAction,
  type ActivityLogEntry,
  type ActivityState,
  type AnnouncementData,
  type InternalActivitiesData,
  type MonthlyGoalData,
  type MonthlyGoalItem,
  type MonthlyGoalStatus,
  type SlideViewConfig,
  type SlideViewType,
} from './modelos';
import type { VistaProgramacionResponse, VistaPuntualidadDiaResponse, VistaPuntualidadMesResponse, VistaPuntualidadSemanaResponse } from './modelos/sprint2';
import { computeMonthlyGoal, getCurrentMonthYear } from './meta';
import { addDaysISO, limaTodayKey, mondayOfWeek } from './motor';

type Fila = Record<string, unknown>;

export const VISTA_DESDE_RPTECH: Record<string, SlideViewType> = {
  programacion: 'servicios',
  proximos_servicios: 'proximos_servicios',
  puntualidad_dia: 'puntualidad',
  puntualidad_semana: 'puntualidad_semana',
  puntualidad_mes: 'puntualidad_mes',
  anuncios: 'anuncio',
  meta: 'meta',
  actividades: 'actividades',
};

export const TITULO_VISTA: Partial<Record<SlideViewType, string>> = {
  servicios: 'Servicios de hoy',
  proximos_servicios: 'Próximos servicios y por agendar',
  puntualidad: 'Puntualidad de hoy',
  puntualidad_semana: 'Puntualidad semanal',
  puntualidad_mes: 'Puntualidad mensual',
  meta: 'Meta del mes',
  anuncio: 'Anuncio de hoy',
  actividades: 'Actividades internas',
};

function falla(error: { message: string; code?: string }): never {
  throw new Error(mensaje(error));
}

/** Rotación de la pantalla en el formato de SIMON; las vistas sin fila quedan apagadas. */
export async function leerVistas(pantallaId: string): Promise<SlideViewConfig[]> {
  const { data, error } = await supabase()
    .from('simon_pantalla_vistas')
    .select('vista, orden, segundos, activa')
    .eq('pantalla_id', pantallaId)
    .order('orden', { ascending: true });
  if (error) falla(error);
  const vistas: SlideViewConfig[] = [];
  const vistos = new Set<SlideViewType>();
  for (const fila of (data ?? []) as Fila[]) {
    const tipo = VISTA_DESDE_RPTECH[String(fila.vista)];
    if (!tipo || vistos.has(tipo)) continue;
    vistos.add(tipo);
    vistas.push({
      id: DEFAULT_VIEWS_CONFIG.find((v) => v.tipo === tipo)?.id ?? 100 + vistas.length,
      tipo,
      title: TITULO_VISTA[tipo] ?? tipo,
      order: Number(fila.orden),
      seconds: Number(fila.segundos) || 10,
      active: Boolean(fila.activa),
    });
  }
  let orden = vistas.reduce((max, v) => Math.max(max, v.order), 0) + 1;
  for (const tipo of Object.values(VISTA_DESDE_RPTECH)) {
    if (vistos.has(tipo)) continue;
    vistas.push({ id: 200 + orden, tipo, title: TITULO_VISTA[tipo] ?? tipo, order: orden++, seconds: 10, active: false });
  }
  return vistas;
}

interface Fijados {
  semanas: string[];
  mes: { anio: number; mes: number } | null;
  disponible: { title: string; requirement: string };
}

/** Semanas y mes que la gerencia fijó para la TV; sin fijar, esta semana y la anterior. */
export async function leerFijados(): Promise<Fijados> {
  const { data, error } = await supabase()
    .from('simon_configuracion')
    .select('semana_tv_primera, semana_tv_segunda, mes_tv_anio, mes_tv_mes, disponible_titulo, disponible_requisito')
    .maybeSingle();
  if (error) falla(error);
  const c = (data ?? {}) as Fila;
  const primera = (c.semana_tv_primera as string | null) || mondayOfWeek(limaTodayKey());
  const segunda = (c.semana_tv_segunda as string | null) || addDaysISO(primera, -7);
  return {
    semanas: segunda && segunda !== primera ? [primera, segunda] : [primera],
    mes: c.mes_tv_anio ? { anio: Number(c.mes_tv_anio), mes: Number(c.mes_tv_mes) } : null,
    disponible: { title: String(c.disponible_titulo ?? ''), requirement: String(c.disponible_requisito ?? '') },
  };
}

export async function leerProgramacion(codigo: string): Promise<VistaProgramacionResponse> {
  const { data, error } = await supabase().rpc('simon_vista_programacion', { p_pantalla: codigo });
  if (error) falla(error);
  return data as VistaProgramacionResponse;
}

export async function leerPuntualidadDia(codigo: string): Promise<VistaPuntualidadDiaResponse> {
  const { data, error } = await supabase().rpc('simon_vista_puntualidad_dia', { p_pantalla: codigo });
  if (error) falla(error);
  return data as VistaPuntualidadDiaResponse;
}

export async function leerPuntualidadSemanas(codigo: string, lunes: string[]): Promise<VistaPuntualidadSemanaResponse[]> {
  const semanas = await Promise.all(
    lunes.map(async (p_lunes) => {
      const { data, error } = await supabase().rpc('simon_vista_puntualidad_semana', { p_pantalla: codigo, p_lunes });
      if (error) falla(error);
      return data as VistaPuntualidadSemanaResponse;
    }),
  );
  return semanas.filter(Boolean);
}

export async function leerPuntualidadMes(mes: { anio: number; mes: number } | null): Promise<VistaPuntualidadMesResponse> {
  const { data, error } = await supabase().rpc('simon_vista_puntualidad_mes', mes ? { p_anio: mes.anio, p_mes: mes.mes } : {});
  if (error) falla(error);
  return data as VistaPuntualidadMesResponse;
}

/** Metas del mes actual, como getMonthlyGoalRemote de SIMON. */
export async function leerMeta(): Promise<MonthlyGoalData | null> {
  const actual = getCurrentMonthYear();
  const { data, error } = await supabase()
    .from('simon_metas')
    .select('id, porcentaje, titulo, estado, visible, fecha_limite, imagen_url, creado_en')
    .eq('anio', actual.year)
    .eq('mes', actual.month)
    .order('creado_en', { ascending: true });
  if (error) falla(error);
  if (!data?.length) return null;
  const items: MonthlyGoalItem[] = (data as Fila[]).map((f) => ({
    id: String(f.id),
    title: String(f.titulo ?? '').trim() || 'Meta comercial del mes',
    progressPercentage: Math.max(0, Math.min(100, Number(f.porcentaje ?? 0))),
    status: ((f.estado as string) || 'iniciado') as MonthlyGoalStatus,
    visible: (f.visible as boolean | null) ?? true,
    imageDataUrl: (f.imagen_url as string | null) ?? null,
    deadlineDate: (f.fecha_limite as string | null) ?? actual.lastDayISO,
  }));
  const principal = items.find((i) => i.visible) ?? items[0];
  return computeMonthlyGoal(principal.progressPercentage, actual.monthName, items, actual.year);
}

/** Anuncios activos y vigentes ahora (filterActiveAnnouncements de SIMON). */
export async function leerAnuncios(): Promise<AnnouncementData[]> {
  const { data, error } = await supabase()
    .from('simon_anuncios')
    .select('id, etiqueta, titulo, descripcion, responsables, desde, hasta, activo, orden')
    .order('orden', { ascending: true });
  if (error) falla(error);
  const ahora = Date.now();
  return ((data ?? []) as Fila[])
    .map((f) => ({
      id: String(f.id),
      timeTag: String(f.etiqueta ?? ''),
      title: String(f.titulo ?? ''),
      description: String(f.descripcion ?? ''),
      responsibleGuides: Array.isArray(f.responsables) ? (f.responsables as string[]) : [],
      remainingSeconds: 0,
      startsAt: String(f.desde ?? ''),
      endsAt: String(f.hasta ?? ''),
      active: Boolean(f.activo),
    }))
    .filter((a) => {
      if (!a.active) return false;
      const desde = a.startsAt ? Date.parse(a.startsAt) : NaN;
      const hasta = a.endsAt ? Date.parse(a.endsAt) : NaN;
      return !(ahora < desde) && !(ahora > hasta);
    });
}

/** Actividades internas con su bitácora (listActivitiesRemote de SIMON). */
export async function leerActividades(disponible: Fijados['disponible']): Promise<InternalActivitiesData> {
  const db = supabase();
  const [acts, logs, personas] = await Promise.all([
    db.from('simon_actividades').select('id, persona_id, titulo, estado, siguiente_paso'),
    db
      .from('simon_actividades_bitacora')
      .select('id, actividad_id, autor_nombre, accion, que_hizo, pendiente, siguiente_paso, creado_en')
      .order('creado_en', { ascending: false })
      .limit(100),
    db.from('asistencia_personas').select('id, nombre_mostrar, nombre_corto'),
  ]);
  if (acts.error) falla(acts.error);
  const nombre = new Map<string, string>();
  for (const p of (personas.data ?? []) as Fila[]) nombre.set(String(p.id), String(p.nombre_corto || p.nombre_mostrar));
  const activities = ((acts.data ?? []) as Fila[]).map((f) => ({
    id: String(f.id),
    technicianName: (f.persona_id ? nombre.get(String(f.persona_id)) : undefined) ?? 'Sin asignar',
    activityTitle: String(f.titulo ?? ''),
    state: f.estado as ActivityState,
    nextStep: String(f.siguiente_paso ?? ''),
  }));
  const activityLog: ActivityLogEntry[] = ((logs.data ?? []) as Fila[]).map((f) => ({
    id: String(f.id),
    activityId: String(f.actividad_id),
    authorName: String(f.autor_nombre ?? ''),
    action: f.accion as ActivityLogAction,
    whatDidYouDo: String(f.que_hizo ?? ''),
    pending: String(f.pendiente ?? ''),
    nextStep: String(f.siguiente_paso ?? ''),
    createdAt: String(f.creado_en),
  }));
  const cuenta = (estado: ActivityState) => activities.filter((a) => a.state === estado).length;
  return {
    inProgressCount: cuenta('en_curso'),
    pausedByServiceCount: cuenta('pausada_por_servicio'),
    readyForReviewCount: cuenta('lista_para_revision'),
    activities,
    availableToTake: disponible,
    activityLog,
  };
}
