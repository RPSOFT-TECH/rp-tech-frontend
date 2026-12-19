// SIMON dentro de RP-TECH: datos del menú Pantalla TV.
// Misma base que el /admin de SIMON (tablas simon_* y funciones simon_orden,
// simon_ajustar_pantalla, simon_vista_programacion, simon_comparar_fuentes).
// RLS decide quién escribe: coordinación y gerencia el contenido; solo
// gerencia las vistas y la configuración (simon_puede_configurar).

import type { Resultado } from '../datos-simulados/types';
import { supabase } from './cliente';
import { fallo, mensaje, ok } from './base';

type Fila = Record<string, unknown>;

// ---------------------------------------------------------------------------
// Vistas de la TV
// ---------------------------------------------------------------------------
export const VISTAS = [
  'programacion',
  'proximos_servicios',
  'puntualidad_dia',
  'puntualidad_semana',
  'puntualidad_mes',
  'anuncios',
  'meta',
  'actividades',
] as const;
export type VistaTv = (typeof VISTAS)[number];

export const NOMBRE_VISTA: Record<VistaTv, string> = {
  programacion: 'Servicios de hoy',
  proximos_servicios: 'Próximos servicios',
  puntualidad_dia: 'Puntualidad de hoy',
  puntualidad_semana: 'Puntualidad semanal',
  puntualidad_mes: 'Puntualidad mensual',
  anuncios: 'Anuncios',
  meta: 'Meta del mes',
  actividades: 'Actividades internas',
};

export const SEGUNDOS_MIN = 3;
export const SEGUNDOS_MAX = 600;

/** Un guardado sin filas devueltas es RLS que no dejó cambiar nada. */
const SIN_PERMISO = 'No se guardó: tu rol no puede cambiar esto.';

async function conFilas(promesa: PromiseLike<{ data: unknown[] | null; error: { message: string; code?: string } | null }>): Promise<Resultado<true>> {
  const { data, error } = await promesa;
  if (error) return fallo(mensaje(error));
  return data?.length ? ok(true) : fallo(SIN_PERMISO);
}

// ---------------------------------------------------------------------------
// Pantallas y control en vivo
// ---------------------------------------------------------------------------
export interface PantallaTv {
  id: string;
  codigo: string;
  nombre: string;
  activa: boolean;
}

export async function pantallas(): Promise<Resultado<PantallaTv[]>> {
  const { data, error } = await supabase().from('simon_pantallas').select('id, codigo, nombre, activa').order('codigo');
  return error ? fallo(mensaje(error)) : ok((data ?? []) as PantallaTv[]);
}

export interface EstadoTv {
  vista_actual: VistaTv | null;
  en_pausa: boolean;
  pausa_hasta: string | null;
  tema: 'claro' | 'oscuro';
  musica_lista: string | null;
  musica_sonando: boolean;
}

/** La pausa vence sola: una vencida cuenta como levantada (igual que simon_orden). */
export function pausaVigente(e: EstadoTv | null): boolean {
  return !!e?.en_pausa && (!e.pausa_hasta || new Date(e.pausa_hasta) > new Date());
}

export async function estadoTv(pantallaId: string): Promise<Resultado<EstadoTv | null>> {
  const { data, error } = await supabase()
    .from('simon_pantalla_estado')
    .select('vista_actual, en_pausa, pausa_hasta, tema, musica_lista, musica_sonando')
    .eq('pantalla_id', pantallaId)
    .maybeSingle();
  if (error) return fallo(mensaje(error));
  if (!data) return ok(null);
  const f = data as Fila;
  return ok({
    vista_actual: (f.vista_actual as VistaTv | null) ?? null,
    en_pausa: !!f.en_pausa,
    pausa_hasta: (f.pausa_hasta as string | null) ?? null,
    tema: f.tema === 'oscuro' ? 'oscuro' : 'claro',
    musica_lista: (f.musica_lista as string | null) ?? null,
    musica_sonando: !!f.musica_sonando,
  });
}

export type AccionTv = 'anterior' | 'siguiente' | 'pausa' | 'play' | 'ir_a';

export async function ordenTv(codigo: string, accion: AccionTv, vista: VistaTv | null = null): Promise<Resultado<true>> {
  const { error } = await supabase().rpc('simon_orden', { p_pantalla: codigo, p_accion: accion, p_vista: vista });
  return error ? fallo(mensaje(error)) : ok(true);
}

export interface AjustesTv {
  tema?: 'claro' | 'oscuro';
  musica_lista?: string | null;
  musica_sonando?: boolean;
  saltar?: boolean;
}

export async function ajustarTv(codigo: string, ajustes: AjustesTv): Promise<Resultado<true>> {
  const { error } = await supabase().rpc('simon_ajustar_pantalla', { p_pantalla: codigo, p_ajustes: ajustes });
  if (error && /no tiene estado/i.test(error.message)) {
    return fallo('La TV todavía no tiene estado: dale una orden primero (por ejemplo, Reanudar).');
  }
  return error ? fallo(mensaje(error)) : ok(true);
}

// ---------------------------------------------------------------------------
// Orden y tiempo de las vistas (solo gerencia escribe)
// ---------------------------------------------------------------------------
export interface VistaPantalla {
  vista: VistaTv;
  orden: number;
  segundos: number;
  activa: boolean;
  /** false si la vista todavía no existe para esta pantalla. */
  guardada: boolean;
}

/** Las 8 vistas posibles: las guardadas en su orden y luego las que faltan, apagadas. */
export async function vistasPantalla(pantallaId: string): Promise<Resultado<VistaPantalla[]>> {
  const { data, error } = await supabase()
    .from('simon_pantalla_vistas')
    .select('vista, orden, segundos, activa')
    .eq('pantalla_id', pantallaId)
    .order('orden');
  if (error) return fallo(mensaje(error));
  const guardadas = ((data ?? []) as Fila[]).map((f) => ({
    vista: f.vista as VistaTv,
    orden: Number(f.orden),
    segundos: Number(f.segundos ?? 10),
    activa: !!f.activa,
    guardada: true,
  }));
  const faltan = VISTAS.filter((v) => !guardadas.some((g) => g.vista === v)).map((vista, i) => ({
    vista,
    orden: guardadas.length + i + 1,
    segundos: 10,
    activa: false,
    guardada: false,
  }));
  return ok([...guardadas, ...faltan]);
}

export function validarVistas(lista: VistaPantalla[]): string | null {
  if (!lista.some((v) => v.activa)) return 'Deja al menos una vista activa: la TV no puede quedar sin vistas.';
  const mal = lista.find((v) => !Number.isInteger(v.segundos) || v.segundos < SEGUNDOS_MIN || v.segundos > SEGUNDOS_MAX);
  return mal ? `${NOMBRE_VISTA[mal.vista]}: los segundos van de ${SEGUNDOS_MIN} a ${SEGUNDOS_MAX}.` : null;
}

export async function guardarVistas(pantallaId: string, lista: VistaPantalla[]): Promise<Resultado<true>> {
  const problema = validarVistas(lista);
  if (problema) return fallo(problema);
  // Las que faltan y siguen apagadas no se crean: no cambian nada en la TV.
  const filas = lista
    .filter((v) => v.guardada || v.activa)
    .map((v, i) => ({ pantalla_id: pantallaId, vista: v.vista, orden: i + 1, segundos: v.segundos, activa: v.activa }));
  return conFilas(supabase().from('simon_pantalla_vistas').upsert(filas, { onConflict: 'pantalla_id,vista' }).select('id'));
}

// ---------------------------------------------------------------------------
// Vista previa: lo que la TV muestra (casos de RP-TECH y manuales)
// ---------------------------------------------------------------------------
export interface ServicioTv {
  n: number;
  origen: 'rptech' | 'manual';
  numero_orden: string | null;
  cliente: string | null;
  ubicacion: string | null;
  servicio: string | null;
  maquina: string | null;
  tecnico: string | null;
  fecha: string | null;
  hora: string | null;
  estado_texto: string;
  prioridad_nivel: string | null;
  motivo_espera: string | null;
  /** Va a la diapositiva Próximos: no es de hoy ni está pendiente. */
  proximo: boolean;
}

export interface ProgramacionTv {
  fecha: string;
  fuente: 'rptech' | 'manual' | 'ambas';
  servicios: ServicioTv[];
  indicadores: Record<string, number>;
}

export async function programacion(codigo: string, fecha: string): Promise<Resultado<ProgramacionTv>> {
  const { data, error } = await supabase().rpc('simon_vista_programacion', { p_pantalla: codigo, p_fecha: fecha });
  if (error) return fallo(mensaje(error));
  const r = (data ?? {}) as Fila;
  const dia = String(r.fecha ?? fecha);
  const servicios = ((r.servicios ?? []) as Fila[]).map((s) => {
    const estado = String(s.estado ?? '');
    const fechaServicio = (s.fecha as string | null) ?? null;
    return {
      n: Number(s.n),
      origen: s.origen === 'manual' ? 'manual' : 'rptech',
      numero_orden: (s.numero_orden as string | null) ?? null,
      cliente: (s.cliente as string | null) ?? null,
      ubicacion: (s.ubicacion as string | null) ?? null,
      servicio: (s.servicio_nombre as string | null) ?? (s.servicio as string | null) ?? null,
      maquina: (s.maquina as string | null) ?? null,
      tecnico: (s.tecnico as string | null) ?? null,
      fecha: fechaServicio,
      hora: (s.hora as string | null) ?? null,
      estado_texto: String(s.estado_texto ?? estado),
      prioridad_nivel: (s.prioridad_nivel as string | null) ?? null,
      motivo_espera: (s.motivo_espera as string | null) ?? null,
      proximo: !['en_espera', 'cotizar', 'sin_tecnico'].includes(estado) && fechaServicio !== dia,
    } satisfies ServicioTv;
  });
  return ok({
    fecha: dia,
    fuente: (r.fuente as ProgramacionTv['fuente']) ?? 'ambas',
    servicios,
    indicadores: (r.indicadores ?? {}) as Record<string, number>,
  });
}

/** número de orden → id del caso, para abrirlo en Casos. */
export async function idsDeCasos(numeros: string[]): Promise<Record<string, string>> {
  if (numeros.length === 0) return {};
  const { data } = await supabase().from('casos').select('id, numero').in('numero', numeros);
  return Object.fromEntries(((data ?? []) as Fila[]).map((c) => [String(c.numero), String(c.id)]));
}

// ---------------------------------------------------------------------------
// Servicios manuales (los que no son casos de RP-TECH)
// ---------------------------------------------------------------------------
export const ESTADOS_MANUAL = ['programado', 'atendiendo', 'en_espera', 'terminado'] as const;
export type EstadoManual = (typeof ESTADOS_MANUAL)[number];
export const PRIORIDADES = ['critica', 'alta', 'media', 'programada'] as const;
export type Prioridad = (typeof PRIORIDADES)[number];

export interface ServicioManual {
  id: string | null;
  fecha: string | null;
  hora: string | null;
  cliente_id: string | null;
  cliente_nombre: string | null;
  cliente_texto: string | null;
  tipo_servicio_id: string | null;
  linea_id: string | null;
  modalidad_id: string | null;
  ciudad_id: string | null;
  tecnico_id: string | null;
  acompanante_id: string | null;
  prioridad: string;
  estado: EstadoManual;
  motivo_espera_id: string | null;
  posventa_pendiente: boolean;
}

export const SERVICIO_VACIO: ServicioManual = {
  id: null,
  fecha: null,
  hora: null,
  cliente_id: null,
  cliente_nombre: null,
  cliente_texto: null,
  tipo_servicio_id: null,
  linea_id: null,
  modalidad_id: null,
  ciudad_id: null,
  tecnico_id: null,
  acompanante_id: null,
  prioridad: 'media',
  estado: 'programado',
  motivo_espera_id: null,
  posventa_pendiente: false,
};

const SELECT_MANUAL =
  'id, fecha, hora, cliente_id, cliente_texto, tipo_servicio_id, linea_id, modalidad_id, ciudad_id, tecnico_id, acompanante_id, prioridad, estado, motivo_espera_id, posventa_pendiente, cliente:clientes(razon_social)';

/** Los que todavía cuentan para la TV: no terminados o de los últimos 7 días. */
export async function serviciosManuales(desde: string): Promise<Resultado<ServicioManual[]>> {
  const { data, error } = await supabase()
    .from('simon_servicios_manuales')
    .select(SELECT_MANUAL)
    .or(`estado.neq.terminado,fecha.gte.${desde},posventa_pendiente.eq.true`)
    .order('fecha', { ascending: true, nullsFirst: false })
    .order('hora', { ascending: true, nullsFirst: true });
  if (error) return fallo(mensaje(error));
  return ok(
    ((data ?? []) as Fila[]).map((f) => {
      const cliente = (Array.isArray(f.cliente) ? f.cliente[0] : f.cliente) as { razon_social?: string } | null;
      return {
        id: String(f.id),
        fecha: (f.fecha as string | null) ?? null,
        hora: f.hora ? String(f.hora).slice(0, 5) : null,
        cliente_id: (f.cliente_id as string | null) ?? null,
        cliente_nombre: cliente?.razon_social ?? null,
        cliente_texto: (f.cliente_texto as string | null) ?? null,
        tipo_servicio_id: (f.tipo_servicio_id as string | null) ?? null,
        linea_id: (f.linea_id as string | null) ?? null,
        modalidad_id: (f.modalidad_id as string | null) ?? null,
        ciudad_id: (f.ciudad_id as string | null) ?? null,
        tecnico_id: (f.tecnico_id as string | null) ?? null,
        acompanante_id: (f.acompanante_id as string | null) ?? null,
        prioridad: String(f.prioridad ?? 'media'),
        estado: (f.estado as EstadoManual) ?? 'programado',
        motivo_espera_id: (f.motivo_espera_id as string | null) ?? null,
        posventa_pendiente: !!f.posventa_pendiente,
      };
    }),
  );
}

export function validarServicio(s: ServicioManual): string | null {
  const texto = s.cliente_texto?.trim() ?? '';
  if (!s.cliente_id && texto.length < 2) return 'Elige un cliente o escribe su nombre (mínimo 2 letras).';
  if (texto.length > 120) return 'El nombre del cliente es muy largo (máximo 120).';
  if (s.acompanante_id && s.acompanante_id === s.tecnico_id) return 'El acompañante no puede ser el mismo técnico.';
  if (s.estado === 'en_espera' && !s.motivo_espera_id) return 'Elige el motivo de la espera.';
  if (s.hora && !s.fecha) return 'Para poner hora, primero elige la fecha.';
  return null;
}

export async function guardarServicio(s: ServicioManual): Promise<Resultado<true>> {
  const problema = validarServicio(s);
  if (problema) return fallo(problema);
  const fila = {
    fecha: s.fecha,
    hora: s.hora,
    cliente_id: s.cliente_id,
    cliente_texto: s.cliente_id ? null : s.cliente_texto?.trim() || null,
    tipo_servicio_id: s.tipo_servicio_id,
    linea_id: s.linea_id,
    modalidad_id: s.modalidad_id,
    ciudad_id: s.ciudad_id,
    tecnico_id: s.tecnico_id,
    acompanante_id: s.acompanante_id,
    prioridad: s.prioridad,
    estado: s.estado,
    motivo_espera_id: s.estado === 'en_espera' ? s.motivo_espera_id : null,
    posventa_pendiente: s.posventa_pendiente,
  };
  const tabla = supabase().from('simon_servicios_manuales');
  return conFilas(s.id ? tabla.update(fila).eq('id', s.id).select('id') : tabla.insert(fila).select('id'));
}

export async function borrarServicio(id: string): Promise<Resultado<true>> {
  return conFilas(supabase().from('simon_servicios_manuales').delete().eq('id', id).select('id'));
}

export interface Opcion {
  id: string;
  nombre: string;
}

export interface CatalogosTv {
  tipos: Opcion[];
  lineas: Opcion[];
  modalidades: Opcion[];
  motivos: Opcion[];
  ciudades: Opcion[];
  personas: Opcion[];
}

export async function catalogosTv(): Promise<Resultado<CatalogosTv>> {
  const sb = supabase();
  const activos = (tabla: string) => sb.from(tabla).select('id, nombre').eq('activo', true).order('orden').order('nombre');
  const [tipos, lineas, modalidades, motivos, ciudades, personas] = await Promise.all([
    activos('tipos_servicio'),
    activos('lineas_maquina'),
    activos('modalidades'),
    activos('motivos_espera'),
    activos('ciudades'),
    sb.from('asistencia_personas').select('id, nombre_corto, nombre_mostrar').eq('estado', 'activa').order('nombre_corto'),
  ]);
  const error = tipos.error ?? lineas.error ?? modalidades.error ?? motivos.error ?? ciudades.error ?? personas.error;
  if (error) return fallo(mensaje(error));
  return ok({
    tipos: (tipos.data ?? []) as Opcion[],
    lineas: (lineas.data ?? []) as Opcion[],
    modalidades: (modalidades.data ?? []) as Opcion[],
    motivos: (motivos.data ?? []) as Opcion[],
    ciudades: (ciudades.data ?? []) as Opcion[],
    personas: ((personas.data ?? []) as Fila[]).map((p) => ({ id: String(p.id), nombre: String(p.nombre_corto || p.nombre_mostrar) })),
  });
}

// ---------------------------------------------------------------------------
// Contenido: meta del mes, anuncios, cinta y actividades internas
// ---------------------------------------------------------------------------
export const ESTADOS_META = ['iniciado', 'en_progreso', 'finalizado', 'pausado', 'cancelado'] as const;

export interface MetaTv {
  id: string | null;
  anio: number;
  mes: number;
  titulo: string;
  porcentaje: number;
  estado: (typeof ESTADOS_META)[number];
  visible: boolean;
  fecha_limite: string | null;
  imagen_url: string | null;
}

export async function metas(): Promise<Resultado<MetaTv[]>> {
  const { data, error } = await supabase()
    .from('simon_metas')
    .select('id, anio, mes, titulo, porcentaje, estado, visible, fecha_limite, imagen_url')
    .order('anio', { ascending: false })
    .order('mes', { ascending: false });
  if (error) return fallo(mensaje(error));
  return ok(((data ?? []) as Fila[]).map((f) => ({ ...(f as unknown as MetaTv), porcentaje: Number(f.porcentaje ?? 0), titulo: String(f.titulo ?? '') })));
}

export function validarMeta(m: MetaTv): string | null {
  const titulo = m.titulo.trim();
  if (titulo.length < 2 || titulo.length > 120) return 'El título va de 2 a 120 letras.';
  if (!Number.isFinite(m.porcentaje) || m.porcentaje < 0 || m.porcentaje > 100) return 'El avance va de 0 a 100 %.';
  if (m.imagen_url && !/^https:\/\//.test(m.imagen_url.trim())) return 'La imagen debe ser un enlace https://.';
  return null;
}

export async function guardarMeta(m: MetaTv): Promise<Resultado<true>> {
  const problema = validarMeta(m);
  if (problema) return fallo(problema);
  const fila = {
    anio: m.anio,
    mes: m.mes,
    titulo: m.titulo.trim(),
    porcentaje: m.porcentaje,
    estado: m.estado,
    visible: m.visible,
    fecha_limite: m.fecha_limite || null,
    imagen_url: m.imagen_url?.trim() || null,
  };
  const tabla = supabase().from('simon_metas');
  return conFilas(m.id ? tabla.update(fila).eq('id', m.id).select('id') : tabla.insert(fila).select('id'));
}

export async function borrarMeta(id: string): Promise<Resultado<true>> {
  return conFilas(supabase().from('simon_metas').delete().eq('id', id).select('id'));
}

export interface AnuncioTv {
  id: string | null;
  etiqueta: string | null;
  titulo: string;
  descripcion: string | null;
  responsables: string[];
  desde: string | null;
  hasta: string | null;
  activo: boolean;
}

export async function anuncios(): Promise<Resultado<AnuncioTv[]>> {
  const { data, error } = await supabase()
    .from('simon_anuncios')
    .select('id, etiqueta, titulo, descripcion, responsables, desde, hasta, activo')
    .order('activo', { ascending: false })
    .order('orden')
    .order('creado_en', { ascending: false });
  if (error) return fallo(mensaje(error));
  return ok(((data ?? []) as Fila[]).map((f) => ({ ...(f as unknown as AnuncioTv), responsables: (f.responsables as string[] | null) ?? [] })));
}

export function validarAnuncio(a: AnuncioTv): string | null {
  const titulo = a.titulo.trim();
  if (titulo.length < 2 || titulo.length > 120) return 'El título va de 2 a 120 letras.';
  if ((a.descripcion ?? '').length > 500) return 'La descripción tiene máximo 500 letras.';
  if ((a.etiqueta ?? '').length > 40) return 'La etiqueta tiene máximo 40 letras.';
  if (a.responsables.length > 10) return 'Máximo 10 responsables.';
  if (a.desde && a.hasta && a.hasta <= a.desde) return 'La fecha de fin debe ser posterior a la de inicio.';
  return null;
}

export async function guardarAnuncio(a: AnuncioTv): Promise<Resultado<true>> {
  const problema = validarAnuncio(a);
  if (problema) return fallo(problema);
  const fila = {
    // etiqueta y descripcion son NOT NULL con '' por defecto.
    etiqueta: a.etiqueta?.trim() ?? '',
    titulo: a.titulo.trim(),
    descripcion: a.descripcion?.trim() ?? '',
    responsables: a.responsables.map((r) => r.trim()).filter(Boolean),
    desde: a.desde || null,
    hasta: a.hasta || null,
    activo: a.activo,
  };
  const tabla = supabase().from('simon_anuncios');
  return conFilas(a.id ? tabla.update(fila).eq('id', a.id).select('id') : tabla.insert(fila).select('id'));
}

export async function borrarAnuncio(id: string): Promise<Resultado<true>> {
  return conFilas(supabase().from('simon_anuncios').delete().eq('id', id).select('id'));
}

export const TIPOS_CINTA = ['urgente', 'alerta', 'anuncio', 'por_mejorar', 'logro'] as const;
export type TipoCinta = (typeof TIPOS_CINTA)[number];

export interface CintaTv {
  id: string | null;
  tipo: TipoCinta;
  texto: string;
  activo: boolean;
}

export async function cinta(): Promise<Resultado<CintaTv[]>> {
  const { data, error } = await supabase().from('simon_cinta').select('id, tipo, texto, activo').order('activo', { ascending: false }).order('orden').order('creado_en');
  return error ? fallo(mensaje(error)) : ok((data ?? []) as CintaTv[]);
}

export async function guardarCinta(c: CintaTv): Promise<Resultado<true>> {
  const texto = c.texto.trim();
  if (!texto || texto.length > 200) return fallo('El texto de la cinta va de 1 a 200 letras.');
  const fila = { tipo: c.tipo, texto, activo: c.activo };
  const tabla = supabase().from('simon_cinta');
  return conFilas(c.id ? tabla.update(fila).eq('id', c.id).select('id') : tabla.insert(fila).select('id'));
}

export async function borrarCinta(id: string): Promise<Resultado<true>> {
  return conFilas(supabase().from('simon_cinta').delete().eq('id', id).select('id'));
}

export const ESTADOS_ACTIVIDAD = [
  'asignada',
  'iniciado',
  'en_curso',
  'pausada_por_servicio',
  'bloqueada',
  'lista_para_revision',
  'validada',
  'cancelado',
] as const;
export type EstadoActividad = (typeof ESTADOS_ACTIVIDAD)[number];
export const ACCIONES_BITACORA = ['inicio', 'avance', 'pausa', 'retoma', 'bloqueo', 'entrega', 'validacion'] as const;
export type AccionBitacora = (typeof ACCIONES_BITACORA)[number];

export interface ActividadTv {
  id: string | null;
  persona_id: string | null;
  titulo: string;
  estado: EstadoActividad;
  siguiente_paso: string | null;
}

export interface EntradaBitacora {
  id: string;
  actividad_id: string;
  autor_nombre: string;
  accion: AccionBitacora;
  que_hizo: string;
  pendiente: string | null;
  creado_en: string;
}

export async function actividades(): Promise<Resultado<{ actividades: ActividadTv[]; bitacora: EntradaBitacora[] }>> {
  const sb = supabase();
  const [a, b] = await Promise.all([
    sb.from('simon_actividades').select('id, persona_id, titulo, estado, siguiente_paso').order('actualizado_en', { ascending: false }),
    sb
      .from('simon_actividades_bitacora')
      .select('id, actividad_id, autor_nombre, accion, que_hizo, pendiente, creado_en')
      .order('creado_en', { ascending: false })
      .limit(200),
  ]);
  const error = a.error ?? b.error;
  if (error) return fallo(mensaje(error));
  return ok({ actividades: (a.data ?? []) as ActividadTv[], bitacora: (b.data ?? []) as EntradaBitacora[] });
}

export async function guardarActividad(a: ActividadTv): Promise<Resultado<true>> {
  const titulo = a.titulo.trim();
  if (titulo.length < 2 || titulo.length > 120) return fallo('El título va de 2 a 120 letras.');
  if ((a.siguiente_paso ?? '').length > 200) return fallo('El siguiente paso tiene máximo 200 letras.');
  const fila = { persona_id: a.persona_id, titulo, estado: a.estado, siguiente_paso: a.siguiente_paso?.trim() ?? '' };
  const tabla = supabase().from('simon_actividades');
  return conFilas(a.id ? tabla.update(fila).eq('id', a.id).select('id') : tabla.insert(fila).select('id'));
}

export async function borrarActividad(id: string): Promise<Resultado<true>> {
  return conFilas(supabase().from('simon_actividades').delete().eq('id', id).select('id'));
}

export async function registrarAvance(e: {
  actividad_id: string;
  autor_nombre: string;
  accion: AccionBitacora;
  que_hizo: string;
  pendiente: string;
}): Promise<Resultado<true>> {
  const autor = e.autor_nombre.trim();
  const queHizo = e.que_hizo.trim();
  if (!autor || autor.length > 80) return fallo('Escribe quién registra el avance (máximo 80 letras).');
  if (!queHizo || queHizo.length > 500) return fallo('Escribe qué se hizo (máximo 500 letras).');
  return conFilas(
    supabase()
      .from('simon_actividades_bitacora')
      .insert({ actividad_id: e.actividad_id, autor_nombre: autor, accion: e.accion, que_hizo: queHizo, pendiente: e.pendiente.trim() })
      .select('id'),
  );
}

// ---------------------------------------------------------------------------
// Comparar fuentes y configuración
// ---------------------------------------------------------------------------
export interface ItemComparado {
  cliente: string | null;
  numero_orden?: string | null;
  fecha?: string | null;
  estado_texto?: string | null;
  diferencias?: string[];
}

export interface Comparacion {
  fecha: string;
  iguales: boolean;
  resumen: Record<'rptech' | 'manuales' | 'coinciden' | 'solo_en_rptech' | 'con_diferencias' | 'faltan_en_rptech', number>;
  coinciden: ItemComparado[];
  solo_en_rptech: ItemComparado[];
  faltan_en_rptech: ItemComparado[];
}

export async function compararFuentes(codigo: string, fecha: string): Promise<Resultado<Comparacion>> {
  const { data, error } = await supabase().rpc('simon_comparar_fuentes', { p_pantalla: codigo, p_fecha: fecha });
  return error ? fallo(mensaje(error)) : ok(data as Comparacion);
}

export interface ConfiguracionTv {
  fuente_servicios: 'rptech' | 'manual' | 'ambas';
  minutos_pausa: number;
  meta_texto: string | null;
  disponible_titulo: string | null;
  disponible_requisito: string | null;
  url_vista_previa: string | null;
}

export async function configuracionTv(): Promise<Resultado<ConfiguracionTv | null>> {
  const { data, error } = await supabase()
    .from('simon_configuracion')
    .select('fuente_servicios, minutos_pausa, meta_texto, disponible_titulo, disponible_requisito, url_vista_previa')
    .maybeSingle();
  if (error) return fallo(mensaje(error));
  return ok(data ? ({ ...(data as Fila), minutos_pausa: Number((data as Fila).minutos_pausa ?? 10) } as ConfiguracionTv) : null);
}

export function validarConfiguracion(c: ConfiguracionTv): string | null {
  if (!Number.isInteger(c.minutos_pausa) || c.minutos_pausa < 1 || c.minutos_pausa > 240) return 'La pausa va de 1 a 240 minutos.';
  if ((c.meta_texto ?? '').length > 120) return 'El texto de la meta tiene máximo 120 letras.';
  if ((c.disponible_titulo ?? '').length > 120) return 'El título de "disponible" tiene máximo 120 letras.';
  if ((c.disponible_requisito ?? '').length > 200) return 'El requisito de "disponible" tiene máximo 200 letras.';
  if (c.url_vista_previa && !/^https:\/\//.test(c.url_vista_previa.trim())) return 'La dirección de la vista previa debe empezar con https://.';
  return null;
}

export async function guardarConfiguracionTv(c: ConfiguracionTv): Promise<Resultado<true>> {
  const problema = validarConfiguracion(c);
  if (problema) return fallo(problema);
  return conFilas(
    supabase()
      .from('simon_configuracion')
      .update({
        fuente_servicios: c.fuente_servicios,
        minutos_pausa: c.minutos_pausa,
        meta_texto: c.meta_texto?.trim() ?? '',
        disponible_titulo: c.disponible_titulo?.trim() || null,
        disponible_requisito: c.disponible_requisito?.trim() || null,
        url_vista_previa: c.url_vista_previa?.trim() || null,
      })
      .not('id', 'is', null)
      .select('id'),
  );
}
