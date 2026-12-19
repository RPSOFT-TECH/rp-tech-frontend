// SINOT (SINOT-S1-T12): datos de las pantallas de Asistencia.
// Backend: tablas sinot_* y funciones sinot_decidir, sinot_reprocesar,
// sinot_memorandum_* y la Edge Function sinot-memorandum-pdf.

import { hoyLima, sumarDias } from '../datos-simulados/fecha';
import type { Resultado } from '../datos-simulados/types';
import { supabase } from './cliente';
import { fallo, mensaje, nombreSeguro, ok } from './base';
import { obtenerUsuarioActual } from './sesion';

export type TramoSinot = 'leve' | 'grave' | 'muy_grave' | 'fuera_de_hora' | 'a_tiempo';
export type EstadoTardanza = 'vigente' | 'por_decidir' | 'autorizada' | 'no_autorizada' | 'anulada';
export type EstadoMensaje = 'por_aprobar' | 'por_enviar' | 'enviando' | 'enviado' | 'fallido' | 'incierto' | 'anulado';
export type EstadoMeta = 'aceptado' | 'enviado' | 'entregado' | 'leido' | 'fallido';
export type ProveedorWhatsApp = 'manual' | 'api_meta';
export type TipoMensaje = 'aviso' | 'advertencia' | 'memorandum' | 'correccion';
export type EstadoMemorandum = 'por_validar' | 'por_imprimir' | 'impreso' | 'entregado' | 'firme' | 'sin_efecto' | 'anulado';
export type TipoNovedad = 'permiso' | 'vacaciones' | 'licencia' | 'feriado' | 'falta' | 'ingreso_en_cliente';

export interface TardanzaSinot {
  id: string;
  persona_id: string;
  persona: string;
  cargo: string | null;
  fecha: string;
  hora_ingreso: string | null;
  minutos: number;
  tramo: TramoSinot;
  en_cliente: boolean;
  periodo: string;
  vez: number | null;
  accion: string | null;
  estado: EstadoTardanza;
  motivo: string | null;
}

export interface MensajeSinot {
  id: string;
  persona_id: string;
  persona: string;
  tipo: TipoMensaje;
  texto: string;
  telefono: string | null;
  estado: EstadoMensaje;
  creado_en: string;
  enviado_en: string | null;
  proveedor: ProveedorWhatsApp | null;
  id_externo: string | null;
  intentos: number;
  error: string | null;
  estado_meta: EstadoMeta | null;
  entregado_en: string | null;
  leido_en: string | null;
  error_meta: string | null;
}

export interface MemorandumSinot {
  id: string;
  numero: string;
  persona_id: string;
  persona: string;
  cargo: string | null;
  periodo: string;
  numero_acumulado: number;
  estado: EstadoMemorandum;
  validado_en: string | null;
  pdf_ruta: string | null;
  impreso_en: string | null;
  entregado_en: string | null;
  foto_cargo_ruta: string | null;
  testigo: string | null;
  explicacion: string | null;
  resultado_en: string | null;
  creado_en: string;
}

export interface PersonaSinot {
  id: string;
  nombre: string;
  cargo: string | null;
  aplica_reglamento: boolean;
}

export interface ConfiguracionSinot {
  periodo_conteo: 'mes' | 'semana';
  hora_envio: string;
  modo_envio: 'revision' | 'automatico';
  proveedor_whatsapp: 'manual' | 'api_meta';
  formato_numeracion: string;
  /** Con el número de prueba de Meta solo se envía a estos destinos (máximo 5). */
  whatsapp_modo_prueba: boolean;
  whatsapp_destinos_prueba: string[];
}

export const MAX_DESTINOS_PRUEBA = 5;

/** Deja solo dígitos y agrega el 51 a un celular peruano de 9 dígitos. */
export function normalizarTelefono(valor: string): string | null {
  const digitos = valor.replace(/\D/g, '');
  if (/^9\d{8}$/.test(digitos)) return `51${digitos}`;
  return /^\d{10,15}$/.test(digitos) ? digitos : null;
}

export interface ReglaSinot {
  id: string;
  vez: number;
  accion: 'aviso' | 'advertencia' | 'memorandum';
}

export interface PlantillaSinot {
  id: string;
  tipo: TipoMensaje;
  texto_plantilla: string;
  /** Nombre e idioma de la plantilla aprobada en Meta (proveedor api_meta). */
  plantilla_meta_nombre: string | null;
  plantilla_meta_idioma: string | null;
}

export interface DatosMemorandum {
  numero: string;
  estado: EstadoMemorandum;
  periodo: string;
  numero_acumulado: number;
  vez_periodo: number;
  persona: { nombre: string; cargo: string | null; area: string | null };
  tardanzas: {
    fecha: string;
    hora_ingreso: string;
    minutos: number;
    tramo: string;
    vez: number | null;
    en_cliente: boolean;
  }[];
  avisos: { fecha: string; tipo: string; medio?: string }[];
  validado_en: string | null;
  validado_por_nombre: string | null;
}

const BUCKET = 'sinot-documentos';

type Fila = Record<string, unknown>;

function persona(rel: unknown): { nombre: string; cargo: string | null } {
  const p = (rel ?? {}) as { nombre_mostrar?: string; cargo?: string | null };
  return { nombre: p.nombre_mostrar ?? '—', cargo: p.cargo ?? null };
}

const SELECT_TARDANZA =
  'id, persona_id, fecha, hora_ingreso, minutos, tramo, en_cliente, periodo, vez, accion, estado, motivo, persona:asistencia_personas(nombre_mostrar, cargo)';

function aTardanza(f: Fila): TardanzaSinot {
  const p = persona(f.persona);
  return {
    id: String(f.id),
    persona_id: String(f.persona_id),
    persona: p.nombre,
    cargo: p.cargo,
    fecha: String(f.fecha),
    hora_ingreso: f.hora_ingreso ? String(f.hora_ingreso).slice(0, 5) : null,
    minutos: Number(f.minutos ?? 0),
    tramo: f.tramo as TramoSinot,
    en_cliente: Boolean(f.en_cliente),
    periodo: String(f.periodo),
    vez: f.vez === null || f.vez === undefined ? null : Number(f.vez),
    accion: (f.accion as string | null) ?? null,
    estado: f.estado as EstadoTardanza,
    motivo: (f.motivo as string | null) ?? null,
  };
}

const SELECT_MENSAJE =
  'id, persona_id, tipo, texto, telefono, estado, creado_en, enviado_en, proveedor, id_externo, intentos, error, estado_meta, entregado_en, leido_en, error_meta, persona:asistencia_personas(nombre_mostrar, cargo)';

function aMensaje(f: Fila): MensajeSinot {
  return {
    id: String(f.id),
    persona_id: String(f.persona_id),
    persona: persona(f.persona).nombre,
    tipo: f.tipo as TipoMensaje,
    texto: String(f.texto ?? ''),
    telefono: (f.telefono as string | null) ?? null,
    estado: f.estado as EstadoMensaje,
    creado_en: String(f.creado_en),
    enviado_en: (f.enviado_en as string | null) ?? null,
    proveedor: (f.proveedor as ProveedorWhatsApp | null) ?? null,
    id_externo: (f.id_externo as string | null) ?? null,
    intentos: Number(f.intentos ?? 0),
    error: (f.error as string | null) ?? null,
    estado_meta: (f.estado_meta as EstadoMeta | null) ?? null,
    entregado_en: (f.entregado_en as string | null) ?? null,
    leido_en: (f.leido_en as string | null) ?? null,
    error_meta: (f.error_meta as string | null) ?? null,
  };
}

const SELECT_MEMORANDUM =
  'id, numero, persona_id, periodo, numero_acumulado, estado, validado_en, pdf_ruta, impreso_en, entregado_en, foto_cargo_ruta, testigo, explicacion, resultado_en, creado_en, persona:asistencia_personas(nombre_mostrar, cargo)';

function aMemorandum(f: Fila): MemorandumSinot {
  const p = persona(f.persona);
  return {
    id: String(f.id),
    numero: String(f.numero),
    persona_id: String(f.persona_id),
    persona: p.nombre,
    cargo: p.cargo,
    periodo: String(f.periodo),
    numero_acumulado: Number(f.numero_acumulado ?? 0),
    estado: f.estado as EstadoMemorandum,
    validado_en: (f.validado_en as string | null) ?? null,
    pdf_ruta: (f.pdf_ruta as string | null) ?? null,
    impreso_en: (f.impreso_en as string | null) ?? null,
    entregado_en: (f.entregado_en as string | null) ?? null,
    foto_cargo_ruta: (f.foto_cargo_ruta as string | null) ?? null,
    testigo: (f.testigo as string | null) ?? null,
    explicacion: (f.explicacion as string | null) ?? null,
    resultado_en: (f.resultado_en as string | null) ?? null,
    creado_en: String(f.creado_en),
  };
}

// ---------------------------------------------------------------------------
// Bandeja del día
// ---------------------------------------------------------------------------
export interface BandejaSinot {
  tardanzas: TardanzaSinot[];
  porDecidir: TardanzaSinot[];
  mensajes: MensajeSinot[];
  modoEnvio: ConfiguracionSinot['modo_envio'];
  proveedor: ProveedorWhatsApp;
}

/** Estados de mensaje que todavía piden una acción de Coordinación. */
export const MENSAJES_PENDIENTES: EstadoMensaje[] = ['por_aprobar', 'por_enviar', 'enviando', 'fallido', 'incierto'];

export async function bandeja(fecha: string): Promise<Resultado<BandejaSinot>> {
  const sb = supabase();
  const [dia, decidir, msgs, cfg] = await Promise.all([
    sb.from('sinot_tardanzas').select(SELECT_TARDANZA).eq('fecha', fecha).neq('estado', 'anulada').order('hora_ingreso'),
    sb.from('sinot_tardanzas').select(SELECT_TARDANZA).eq('estado', 'por_decidir').order('fecha').order('hora_ingreso'),
    sb.from('sinot_mensajes').select(SELECT_MENSAJE).in('estado', MENSAJES_PENDIENTES).order('creado_en').order('id'),
    sb.from('sinot_configuracion').select('modo_envio, proveedor_whatsapp').maybeSingle(),
  ]);
  const error = dia.error ?? decidir.error ?? msgs.error;
  if (error) return fallo(mensaje(error));
  return ok({
    tardanzas: (dia.data ?? []).map((f) => aTardanza(f as Fila)),
    porDecidir: (decidir.data ?? []).map((f) => aTardanza(f as Fila)),
    mensajes: (msgs.data ?? []).map((f) => aMensaje(f as Fila)),
    modoEnvio: ((cfg.data as { modo_envio?: string } | null)?.modo_envio as ConfiguracionSinot['modo_envio']) ?? 'revision',
    proveedor: (cfg.data as { proveedor_whatsapp?: string } | null)?.proveedor_whatsapp === 'api_meta' ? 'api_meta' : 'manual',
  });
}

export async function decidir(tardanzaId: string, autorizado: boolean, motivo: string): Promise<Resultado<true>> {
  const { error } = await supabase().rpc('sinot_decidir', {
    p_tardanza_id: tardanzaId,
    p_autorizado: autorizado,
    p_motivo: motivo.trim() || null,
  });
  return error ? fallo(mensaje(error)) : ok(true);
}

export async function reprocesar(fecha: string): Promise<Resultado<true>> {
  const { error } = await supabase().rpc('sinot_reprocesar', {
    p_fecha: fecha,
  });
  return error ? fallo(mensaje(error)) : ok(true);
}

// ---------------------------------------------------------------------------
// Mensajes de WhatsApp. sinot_mensajes es de solo lectura para el navegador:
// cada cambio pasa por una función de la base o por la Edge Function
// sinot-whatsapp, que validan rol, estado, teléfono y lista de prueba.
// ---------------------------------------------------------------------------

/** Textos para los códigos que devuelven las funciones de mensajes. */
const ERRORES_MENSAJE: Array<[RegExp, string]> = [
  [/requiere_aprobacion/, 'El mensaje debe aprobarse antes de enviarse.'],
  [/ya_tiene_id_externo|ya_enviado/, 'Este mensaje ya se envió.'],
  [/telefono_faltante|sin_telefono/, 'La persona no tiene teléfono de WhatsApp registrado.'],
  [/telefono_invalido/, 'El teléfono de la persona no es válido.'],
  [/destino_no_autorizado/, 'Ese número no está en la lista de destinos de prueba.'],
  [/lista_pruebas_no_configurada/, 'Falta configurar los números de prueba de WhatsApp.'],
  [/plantilla_meta_incompleta|plantilla_no_configurada/, 'La plantilla de Meta de este tipo de mensaje no está configurada.'],
  [/envio_en_curso/, 'El mensaje se está enviando. Espera unos segundos.'],
  [/envio_incierto/, 'No se sabe si el mensaje salió. Revísalo y concílialo.'],
  [/limite_reintentos/, 'Ya se usó el reintento de este mensaje.'],
  [/proveedor_incompatible/, 'Este mensaje no corresponde al modo de envío configurado.'],
  [/whatsapp_no_configurado/, 'WhatsApp todavía no está configurado en el servidor.'],
  [/estado_incompatible|estado_invalido/, 'El mensaje cambió de estado. Actualiza la bandeja.'],
];

function textoErrorMensaje(texto: string): string {
  const encontrado = ERRORES_MENSAJE.find(([patron]) => patron.test(texto));
  return encontrado ? encontrado[1] : mensaje({ message: texto });
}

async function rpcMensaje(nombre: string, args: Record<string, unknown>): Promise<Resultado<Record<string, unknown>>> {
  const { data, error } = await supabase().rpc(nombre, args);
  if (error) {
    return fallo(/permission denied|row-level/i.test(error.message) ? mensaje(error) : textoErrorMensaje(error.message));
  }
  return ok((data ?? {}) as Record<string, unknown>);
}

export async function aprobarMensaje(id: string): Promise<Resultado<true>> {
  const r = await rpcMensaje('sinot_mensaje_aprobar', { p_mensaje_id: id });
  return r.ok ? ok(true) : r;
}

export async function anularMensaje(id: string, motivo: string): Promise<Resultado<true>> {
  const r = await rpcMensaje('sinot_mensaje_anular', { p_mensaje_id: id, p_motivo: motivo.trim() || null });
  return r.ok ? ok(true) : r;
}

/** Proveedor manual: devuelve el enlace wa.me. No marca el mensaje como enviado. */
export async function prepararEnvioManual(id: string): Promise<Resultado<string>> {
  const r = await rpcMensaje('sinot_mensaje_preparar_manual', { p_mensaje_id: id });
  if (!r.ok) return r;
  const digitos = String(r.datos.telefono_digitos ?? '').replace(/\D/g, '');
  if (!digitos) return fallo('La persona no tiene teléfono de WhatsApp registrado.');
  return ok(`https://wa.me/${digitos}?text=${encodeURIComponent(String(r.datos.texto ?? ''))}`);
}

/** Proveedor manual: la persona confirma que ya mandó el mensaje desde su WhatsApp. */
export async function confirmarEnvioManual(id: string): Promise<Resultado<true>> {
  const r = await rpcMensaje('sinot_mensaje_confirmar_manual', { p_mensaje_id: id, p_id_externo: null });
  return r.ok ? ok(true) : r;
}

/** Proveedor api_meta: la Edge Function envía la plantilla y guarda el id de Meta. */
export async function enviarPorApi(id: string): Promise<Resultado<true>> {
  const { data, error } = await supabase().functions.invoke('sinot-whatsapp', {
    body: { accion: 'enviar', mensaje_id: id },
  });
  if (error) {
    let codigo = error.message;
    try {
      const cuerpo = await (error as { context?: Response }).context?.json();
      if (cuerpo?.error) codigo = `${cuerpo.error} ${typeof cuerpo.detalle === 'string' ? cuerpo.detalle : ''}`;
      if (cuerpo?.error === 'meta_error' && cuerpo?.detalle?.mensaje) {
        return fallo(`Meta rechazó el mensaje: ${String(cuerpo.detalle.mensaje)}`);
      }
    } catch {
      // sin cuerpo legible: queda el mensaje del cliente
    }
    return fallo(textoErrorMensaje(codigo));
  }
  return (data as { ok?: boolean } | null)?.ok === false ? fallo('No se pudo enviar el mensaje.') : ok(true);
}

/** Un mensaje fallido vuelve a "por enviar" una sola vez. */
export async function reintentarMensaje(id: string): Promise<Resultado<true>> {
  const r = await rpcMensaje('sinot_mensaje_reintentar', { p_mensaje_id: id });
  return r.ok ? ok(true) : r;
}

/** Envío incierto: Coordinación revisa en Meta o con la persona y decide. */
export async function resolverIncierto(id: string, resolucion: 'enviado' | 'fallido', motivo: string): Promise<Resultado<true>> {
  const r = await rpcMensaje('sinot_mensaje_resolver_incierto', {
    p_mensaje_id: id,
    p_resolucion: resolucion,
    p_motivo: motivo.trim(),
    p_id_externo: null,
  });
  return r.ok ? ok(true) : r;
}

// ---------------------------------------------------------------------------
// Lista de mensajes (todos los estados), para seguir lo que informa Meta
// ---------------------------------------------------------------------------
export type FiltroMensajes = 'todos' | 'pendientes' | 'enviados' | 'fallidos' | 'anulados';

const ESTADOS_FILTRO: Record<Exclude<FiltroMensajes, 'todos'>, EstadoMensaje[]> = {
  pendientes: MENSAJES_PENDIENTES,
  enviados: ['enviado'],
  fallidos: ['fallido', 'incierto'],
  anulados: ['anulado'],
};

export const MENSAJES_POR_PAGINA = 25;

export interface PaginaMensajes {
  mensajes: MensajeSinot[];
  total: number;
}

export async function listarMensajes(filtro: FiltroMensajes, pagina: number): Promise<Resultado<PaginaMensajes>> {
  let consulta = supabase().from('sinot_mensajes').select(SELECT_MENSAJE, { count: 'exact' });
  if (filtro !== 'todos') consulta = consulta.in('estado', ESTADOS_FILTRO[filtro]);
  const desde = pagina * MENSAJES_POR_PAGINA;
  const { data, error, count } = await consulta
    .order('creado_en', { ascending: false })
    .order('id')
    .range(desde, desde + MENSAJES_POR_PAGINA - 1);
  if (error) return fallo(mensaje(error));
  return ok({ mensajes: (data ?? []).map((f) => aMensaje(f as Fila)), total: count ?? 0 });
}

// ---------------------------------------------------------------------------
// Novedad rápida (asistencia_novedades) y recálculo de los días que toca
// ---------------------------------------------------------------------------
export interface NovedadSinot {
  persona_id: string | null;
  tipo: TipoNovedad;
  desde: string;
  hasta: string;
  hora_llegada?: string | null;
  hora_limite?: string | null;
  detalle?: string | null;
}

export async function registrarNovedad(n: NovedadSinot): Promise<Resultado<true>> {
  const { error } = await supabase()
    .from('asistencia_novedades')
    .insert({
      persona_id: n.tipo === 'feriado' ? null : n.persona_id,
      tipo: n.tipo,
      desde: n.desde,
      hasta: n.hasta,
      hora_llegada: n.tipo === 'ingreso_en_cliente' ? n.hora_llegada || null : null,
      hora_limite: n.tipo === 'ingreso_en_cliente' ? n.hora_limite || null : null,
      detalle: n.detalle?.trim() || null,
    });
  if (error) return fallo(mensaje(error));
  // Recalcula los días de la novedad hasta hoy (como máximo 31).
  const hoy = hoyLima();
  let dia = n.desde;
  for (let i = 0; i < 31 && dia <= n.hasta && dia <= hoy; i++) {
    const r = await reprocesar(dia);
    if (!r.ok) return r;
    dia = sumarDias(dia, 1);
  }
  return ok(true);
}

export async function personas(): Promise<PersonaSinot[]> {
  const { data } = await supabase()
    .from('asistencia_personas')
    .select('id, nombre_mostrar, cargo, aplica_reglamento')
    .eq('estado', 'activa')
    .order('nombre_mostrar');
  return (data ?? []).map((f) => ({
    id: String(f.id),
    nombre: String(f.nombre_mostrar),
    cargo: (f.cargo as string | null) ?? null,
    aplica_reglamento: Boolean(f.aplica_reglamento),
  }));
}

// ---------------------------------------------------------------------------
// Memorándums
// ---------------------------------------------------------------------------
export async function memorandums(): Promise<Resultado<MemorandumSinot[]>> {
  const { data, error } = await supabase()
    .from('sinot_memorandums')
    .select(SELECT_MEMORANDUM)
    .order('creado_en', { ascending: false })
    .order('numero', { ascending: false });
  if (error) return fallo(mensaje(error));
  return ok((data ?? []).map((f) => aMemorandum(f as Fila)));
}

export async function datosMemorandum(id: string): Promise<Resultado<DatosMemorandum>> {
  const { data, error } = await supabase().rpc('sinot_memorandum_datos', {
    p_memorandum_id: id,
  });
  if (error || !data) return fallo(mensaje(error));
  return ok(data as DatosMemorandum);
}

/** Validación del Gerente Técnico: genera el PDF y deja el memorándum Por imprimir. */
export async function validarMemorandum(id: string): Promise<Resultado<true>> {
  const { data, error } = await supabase().functions.invoke('sinot-memorandum-pdf', { body: { memorandum_id: id } });
  if (error) {
    let texto = error.message;
    try {
      const cuerpo = await (error as { context?: Response }).context?.json();
      if (cuerpo?.error) texto = String(cuerpo.error);
    } catch {
      // sin cuerpo legible: queda el mensaje del cliente
    }
    return fallo(mensaje({ message: texto }));
  }
  return (data as { ok?: boolean } | null)?.ok === false ? fallo('No se pudo validar el memorándum.') : ok(true);
}

/**
 * La impresión la confirma el agente de recepción. Si falla, Gerencia la
 * registra a mano: RLS solo deja escribir sinot_memorandums a Gerencia y el
 * cambio queda en la auditoría.
 */
export async function registrarImpresionManual(id: string): Promise<Resultado<true>> {
  const sesion = obtenerUsuarioActual();
  if (!sesion) return fallo('Tu sesión venció. Vuelve a iniciar sesión.');
  const ahora = new Date().toISOString();
  const sb = supabase();
  const { data, error } = await sb
    .from('sinot_memorandums')
    .update({ estado: 'impreso', impreso_en: ahora, actualizado_en: ahora })
    .eq('id', id)
    .eq('estado', 'por_imprimir')
    .select('id, empresa_id');
  if (error) return fallo(mensaje(error));
  const fila = data?.[0] as { empresa_id?: string } | undefined;
  if (!fila) return fallo('No se registró: el memorándum ya no está por imprimir o tu rol no lo permite.');
  const { error: errorEvento } = await sb.from('sinot_eventos').insert({
    empresa_id: fila.empresa_id,
    tabla: 'sinot_memorandums',
    registro_id: id,
    accion: 'memorandum_impreso_manual',
    antes: { estado: 'por_imprimir' },
    despues: { estado: 'impreso', impreso_en: ahora },
    usuario_id: sesion.usuario.id,
  });
  return errorEvento ? fallo(mensaje(errorEvento)) : ok(true);
}

export async function anularMemorandum(id: string, motivo: string): Promise<Resultado<true>> {
  const { error } = await supabase().rpc('sinot_memorandum_anular', {
    p_memorandum_id: id,
    p_motivo: motivo,
  });
  return error ? fallo(mensaje(error)) : ok(true);
}

async function subirDocumento(memorandumId: string, carpeta: string, archivo: File): Promise<Resultado<string>> {
  const empresa = obtenerUsuarioActual()?.empresa.id;
  if (!empresa) return fallo('Tu sesión venció. Vuelve a iniciar sesión.');
  const ruta = `${empresa}/${carpeta}/${memorandumId}-${Date.now()}-${nombreSeguro(archivo.name)}`;
  const { error } = await supabase()
    .storage.from(BUCKET)
    .upload(ruta, archivo, { contentType: archivo.type || undefined });
  return error ? fallo(mensaje(error)) : ok(ruta);
}

export async function entregarMemorandum(id: string, foto: File | null, testigo: string): Promise<Resultado<true>> {
  let ruta: string | null = null;
  if (foto) {
    const subida = await subirDocumento(id, 'cargos', foto);
    if (!subida.ok) return subida;
    ruta = subida.datos;
  }
  const { error } = await supabase().rpc('sinot_memorandum_entregar', {
    p_memorandum_id: id,
    p_foto_cargo_ruta: ruta,
    p_testigo: testigo.trim() || null,
  });
  return error ? fallo(mensaje(error)) : ok(true);
}

export async function explicacionMemorandum(id: string, texto: string, archivo: File | null): Promise<Resultado<true>> {
  let ruta: string | null = null;
  if (archivo) {
    const subida = await subirDocumento(id, 'explicaciones', archivo);
    if (!subida.ok) return subida;
    ruta = subida.datos;
  }
  const { error } = await supabase().rpc('sinot_memorandum_explicacion', {
    p_memorandum_id: id,
    p_explicacion: texto.trim() || null,
    p_explicacion_ruta: ruta,
  });
  return error ? fallo(mensaje(error)) : ok(true);
}

export async function resultadoMemorandum(id: string, resultado: 'firme' | 'sin_efecto'): Promise<Resultado<true>> {
  const { error } = await supabase().rpc('sinot_memorandum_resultado', {
    p_memorandum_id: id,
    p_resultado: resultado,
  });
  return error ? fallo(mensaje(error)) : ok(true);
}

export async function enlaceDocumento(ruta: string): Promise<string | null> {
  const { data } = await supabase().storage.from(BUCKET).createSignedUrl(ruta, 600);
  return data?.signedUrl ?? null;
}

// ---------------------------------------------------------------------------
// Historial por persona
// ---------------------------------------------------------------------------
export interface HistorialSinot {
  tardanzas: TardanzaSinot[];
  mensajes: MensajeSinot[];
  memorandums: MemorandumSinot[];
}

export async function historial(personaId: string, desde: string): Promise<Resultado<HistorialSinot>> {
  const sb = supabase();
  const [t, m, mem] = await Promise.all([
    sb.from('sinot_tardanzas').select(SELECT_TARDANZA).eq('persona_id', personaId).gte('fecha', desde).order('fecha', { ascending: false }),
    sb
      .from('sinot_mensajes')
      .select(SELECT_MENSAJE)
      .eq('persona_id', personaId)
      .gte('creado_en', `${desde}T00:00:00-05:00`)
      .order('creado_en', { ascending: false }),
    sb.from('sinot_memorandums').select(SELECT_MEMORANDUM).eq('persona_id', personaId).order('creado_en', { ascending: false }),
  ]);
  const error = t.error ?? m.error ?? mem.error;
  if (error) return fallo(mensaje(error));
  return ok({
    tardanzas: (t.data ?? []).map((f) => aTardanza(f as Fila)),
    mensajes: (m.data ?? []).map((f) => aMensaje(f as Fila)),
    memorandums: (mem.data ?? []).map((f) => aMemorandum(f as Fila)),
  });
}

// ---------------------------------------------------------------------------
// Configuración (la cambia gerencia)
// ---------------------------------------------------------------------------
export interface AjustesSinot {
  configuracion: ConfiguracionSinot | null;
  reglas: ReglaSinot[];
  plantillas: PlantillaSinot[];
}

export async function ajustes(): Promise<Resultado<AjustesSinot>> {
  const sb = supabase();
  const [c, r, p] = await Promise.all([
    sb
      .from('sinot_configuracion')
      .select('periodo_conteo, hora_envio, modo_envio, proveedor_whatsapp, formato_numeracion, whatsapp_modo_prueba, whatsapp_destinos_prueba')
      .maybeSingle(),
    sb.from('sinot_reglas').select('id, vez, accion').eq('conducta', 'tardanza').order('vez'),
    sb.from('sinot_plantillas').select('id, tipo, texto_plantilla, plantilla_meta_nombre, plantilla_meta_idioma').order('tipo'),
  ]);
  const error = c.error ?? r.error ?? p.error;
  if (error) return fallo(mensaje(error));
  const cfg = c.data as (ConfiguracionSinot & { hora_envio: string }) | null;
  return ok({
    configuracion: cfg
      ? { ...cfg, hora_envio: String(cfg.hora_envio).slice(0, 5), whatsapp_destinos_prueba: cfg.whatsapp_destinos_prueba ?? [] }
      : null,
    reglas: (r.data ?? []) as ReglaSinot[],
    plantillas: (p.data ?? []) as PlantillaSinot[],
  });
}

/** Valida lo que se guardaría; devuelve el texto del primer problema. */
export function validarAjustes(a: AjustesSinot): string | null {
  const c = a.configuracion;
  if (c) {
    if (!c.formato_numeracion.trim()) return 'El formato de numeración es obligatorio.';
    if (c.whatsapp_destinos_prueba.length > MAX_DESTINOS_PRUEBA) return `Máximo ${MAX_DESTINOS_PRUEBA} números de prueba.`;
    if (c.whatsapp_destinos_prueba.some((t) => !normalizarTelefono(t))) return 'Hay un número de prueba que no es válido.';
    if (c.proveedor_whatsapp === 'api_meta' && c.whatsapp_modo_prueba && c.whatsapp_destinos_prueba.length === 0) {
      return 'Con el número de prueba de Meta agrega al menos un número de destino.';
    }
    if (c.proveedor_whatsapp === 'api_meta' && a.plantillas.some((p) => !p.plantilla_meta_nombre?.trim())) {
      return 'Para enviar por la API, cada plantilla necesita su nombre en Meta.';
    }
  }
  if (a.plantillas.some((p) => !p.texto_plantilla.trim())) return 'Las plantillas no pueden quedar vacías.';
  return null;
}

/** Sin fila devuelta, RLS no dejó cambiar nada: no es un guardado. */
const SIN_PERMISO = 'No se guardó: solo Gerencia puede cambiar la configuración de SINOT.';

export async function guardarAjustes(a: AjustesSinot): Promise<Resultado<true>> {
  const problema = validarAjustes(a);
  if (problema) return fallo(problema);
  const sb = supabase();
  if (a.configuracion) {
    const c = a.configuracion;
    const { data, error } = await sb
      .from('sinot_configuracion')
      .update({
        ...c,
        formato_numeracion: c.formato_numeracion.trim(),
        whatsapp_destinos_prueba: c.whatsapp_destinos_prueba.map((t) => normalizarTelefono(t) as string),
        actualizado_en: new Date().toISOString(),
      })
      .eq('empresa_id', obtenerUsuarioActual()?.empresa.id ?? '')
      .select('empresa_id');
    if (error) return fallo(mensaje(error));
    if (!data?.length) return fallo(SIN_PERMISO);
  }
  for (const regla of a.reglas) {
    const { data, error } = await sb.from('sinot_reglas').update({ accion: regla.accion }).eq('id', regla.id).select('id');
    if (error) return fallo(mensaje(error));
    if (!data?.length) return fallo(SIN_PERMISO);
  }
  for (const plantilla of a.plantillas) {
    const { data, error } = await sb
      .from('sinot_plantillas')
      .update({
        texto_plantilla: plantilla.texto_plantilla.trim(),
        plantilla_meta_nombre: plantilla.plantilla_meta_nombre?.trim() || null,
        plantilla_meta_idioma: plantilla.plantilla_meta_idioma?.trim() || 'es_PE',
      })
      .eq('id', plantilla.id)
      .select('id');
    if (error) return fallo(mensaje(error));
    if (!data?.length) return fallo(SIN_PERMISO);
  }
  return ok(true);
}
