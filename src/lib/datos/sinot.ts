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
export type EstadoMensaje = 'por_aprobar' | 'por_enviar' | 'enviado' | 'fallido' | 'anulado';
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

const SELECT_MENSAJE = 'id, persona_id, tipo, texto, telefono, estado, creado_en, enviado_en, persona:asistencia_personas(nombre_mostrar, cargo)';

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
}

export async function bandeja(fecha: string): Promise<Resultado<BandejaSinot>> {
  const sb = supabase();
  const [dia, decidir, msgs, cfg] = await Promise.all([
    sb.from('sinot_tardanzas').select(SELECT_TARDANZA).eq('fecha', fecha).neq('estado', 'anulada').order('hora_ingreso'),
    sb.from('sinot_tardanzas').select(SELECT_TARDANZA).eq('estado', 'por_decidir').order('fecha').order('hora_ingreso'),
    sb.from('sinot_mensajes').select(SELECT_MENSAJE).in('estado', ['por_aprobar', 'por_enviar']).order('creado_en').order('id'),
    sb.from('sinot_configuracion').select('modo_envio').maybeSingle(),
  ]);
  const error = dia.error ?? decidir.error ?? msgs.error;
  if (error) return fallo(mensaje(error));
  return ok({
    tardanzas: (dia.data ?? []).map((f) => aTardanza(f as Fila)),
    porDecidir: (decidir.data ?? []).map((f) => aTardanza(f as Fila)),
    mensajes: (msgs.data ?? []).map((f) => aMensaje(f as Fila)),
    modoEnvio: ((cfg.data as { modo_envio?: string } | null)?.modo_envio as ConfiguracionSinot['modo_envio']) ?? 'revision',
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

/** Enlace de WhatsApp (proveedor manual): abre el chat con el número y el texto. */
export function enlaceWhatsApp(telefono: string | null, texto: string): string | null {
  const digitos = (telefono ?? '').replace(/\D/g, '');
  if (digitos.length < 9) return null;
  const numero = digitos.length === 9 ? `51${digitos}` : digitos;
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}

export async function cambiarMensaje(id: string, estado: 'por_enviar' | 'enviado' | 'anulado'): Promise<Resultado<true>> {
  const cambios: Record<string, unknown> = {
    estado,
    actualizado_en: new Date().toISOString(),
  };
  if (estado === 'enviado') {
    cambios.enviado_en = new Date().toISOString();
    cambios.enviado_por = obtenerUsuarioActual()?.usuario.id ?? null;
  }
  const { error } = await supabase().from('sinot_mensajes').update(cambios).eq('id', id);
  return error ? fallo(mensaje(error)) : ok(true);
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
    sb.from('sinot_configuracion').select('periodo_conteo, hora_envio, modo_envio, proveedor_whatsapp, formato_numeracion').maybeSingle(),
    sb.from('sinot_reglas').select('id, vez, accion').eq('conducta', 'tardanza').order('vez'),
    sb.from('sinot_plantillas').select('id, tipo, texto_plantilla').order('tipo'),
  ]);
  const error = c.error ?? r.error ?? p.error;
  if (error) return fallo(mensaje(error));
  const cfg = c.data as (ConfiguracionSinot & { hora_envio: string }) | null;
  return ok({
    configuracion: cfg ? { ...cfg, hora_envio: String(cfg.hora_envio).slice(0, 5) } : null,
    reglas: (r.data ?? []) as ReglaSinot[],
    plantillas: (p.data ?? []) as PlantillaSinot[],
  });
}

export async function guardarAjustes(a: AjustesSinot): Promise<Resultado<true>> {
  const sb = supabase();
  if (a.configuracion) {
    const { error } = await sb
      .from('sinot_configuracion')
      .update({ ...a.configuracion, actualizado_en: new Date().toISOString() })
      .eq('empresa_id', obtenerUsuarioActual()?.empresa.id ?? '');
    if (error) return fallo(mensaje(error));
  }
  for (const regla of a.reglas) {
    const { error } = await sb.from('sinot_reglas').update({ accion: regla.accion }).eq('id', regla.id);
    if (error) return fallo(mensaje(error));
  }
  for (const plantilla of a.plantillas) {
    const texto = plantilla.texto_plantilla.trim();
    if (!texto) return fallo('Las plantillas no pueden quedar vacías.');
    const { error } = await sb.from('sinot_plantillas').update({ texto_plantilla: texto }).eq('id', plantilla.id);
    if (error) return fallo(mensaje(error));
  }
  return ok(true);
}
