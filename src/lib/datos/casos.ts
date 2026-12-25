

import type { Caso, EstadoDelCaso, Prioridad, Reporte, Resultado, ResultadoPosventa, SugerenciaModo, VisitaAgenda } from '../datos-simulados/types';
import type { NuevoCasoInput } from '../datos-simulados/acciones/guardar-caso';
import { supabase } from './cliente';
import { fallo, hora, isoLima, mensaje, ok, tieneRol } from './base';
import { obtenerUsuarioActual } from './sesion';
import { aReporte, leerReporte } from './reportes';

export type { NuevoCasoInput };

export async function crear_caso(datos: NuevoCasoInput): Promise<Resultado<Caso>> {
  if (!obtenerUsuarioActual()) return fallo('Inicia sesión para continuar.');
  if (datos.telefono.trim().length < 6) return fallo('Ingresa un teléfono de al menos 6 caracteres.');
  if (datos.incidencia.trim().length < 5) return fallo('Describe la incidencia.');
  if (datos.modo_sugerido_id && datos.modo_servicio_id !== datos.modo_sugerido_id && !datos.motivo_cambio_modo?.trim()) {
    return fallo('Explica por qué cambias el modo.');
  }

  const { data, error } = await supabase()
    .from('casos')
    .insert({
      canal_id: datos.canal_id,
      cliente_id: datos.cliente_id,
      sede_id: datos.sede_id,
      contacto_id: datos.contacto_id,
      telefono: datos.telefono.trim(),
      equipo_id: datos.equipo_id,
      incidencia: datos.incidencia.trim(),
      tipo_servicio_id: datos.tipo_servicio_id,
      modalidad_id: datos.modalidad_id,
      modo_sugerido_id: datos.modo_sugerido_id,
      modo_servicio_id: datos.modo_servicio_id,
      motivo_cambio_modo: datos.motivo_cambio_modo?.trim() || null,
      caso_origen_id: datos.caso_origen_id ?? null,
      prioridad: datos.prioridad ?? 'media',
      // RPT-S7-T03: el bloque de pago solo se llena con un modo que lo lleve.
      pago_condicion: datos.pago_condicion ?? null,
      pago_monto_estimado: datos.pago_monto_estimado ?? null,
    })
    .select('*')
    .single();
  if (error || !data) return fallo(mensaje(error));
  return ok({
    ...(data as Caso),
    creado_en: isoLima(data.creado_en) ?? data.creado_en,
    cerrado_en: isoLima(data.cerrado_en),
    anulado_en: isoLima(data.anulado_en),
  });
}

/** Cambia la prioridad del caso (coordinador, gerente o superadmin). Queda en su historial. */
export async function cambiar_prioridad(casoId: string, prioridad: Prioridad): Promise<Resultado<Prioridad>> {
  if (!obtenerUsuarioActual()) return fallo('Inicia sesión para continuar.');
  const { data, error } = await supabase().rpc('cambiar_prioridad', { p_caso: casoId, p_prioridad: prioridad });
  if (error) return fallo(mensaje(error));
  return ok(data as Prioridad);
}

export async function sugerir_modo_servicio(p_equipo: string): Promise<Resultado<SugerenciaModo>> {
  const sesion = obtenerUsuarioActual();
  if (!sesion) return fallo('Inicia sesión para continuar.');
  const sb = supabase();
  // RPT-S7-T03: la base devuelve el detalle de la sugerencia, incluido si
  // falta la fecha de instalación (Punto 5 del Sprint 7).
  const { data, error } = await sb.rpc('sugerir_modo_servicio_detalle', { p_equipo });
  if (error || !data) return fallo(error ? mensaje(error) : 'No hay un modo de servicio activo para esta sugerencia.');
  const detalle = data as {
    modo_id?: string | null;
    modo_nombre?: string | null;
    falta_fecha_instalacion?: boolean;
    en_garantia?: boolean;
    antiguedad_meses?: number;
    garantia_meses?: number;
    soporte_vigente?: boolean;
  };
  if (!detalle.modo_id) return fallo('No hay un modo de servicio activo para esta sugerencia.');
  const garantia = Number(detalle.garantia_meses ?? sesion.empresa.parametros?.garantia_meses ?? 12);
  const meses = Number(detalle.antiguedad_meses ?? 0);
  const enGarantia = !!detalle.en_garantia;
  const faltaFecha = !!detalle.falta_fecha_instalacion;
  const antiguedad = meses === 1 ? 'instalado hace 1 mes' : `instalado hace ${meses} meses`;
  const motivo = faltaFecha
    ? 'falta la fecha de instalación: revisa si la máquina está en garantía'
    : enGarantia
      ? `${antiguedad} (garantía de ${garantia} meses)`
      : detalle.soporte_vigente
        ? 'cliente con garantía por insumos'
        : `${antiguedad} y sin garantía por insumos`;
  return ok({
    modo_id: String(detalle.modo_id),
    modo_nombre: String(detalle.modo_nombre ?? ''),
    motivo: `Sugerido: ${motivo}`,
    en_garantia: enGarantia,
    antiguedad_texto: faltaFecha ? 'Sin fecha de instalación' : antiguedad,
    falta_fecha_instalacion: faltaFecha,
  });
}


export async function programar_visita(
  p_caso: string,
  p_tecnico: string,
  p_fecha: string,
  p_hora: string,
  p_tecnico_adjunto?: string | null,
  p_extra?: {
    numero_fisico?: string | null;
    procedimiento?: string | null;
    hora_llegada?: string | null;
    hora_salida?: string | null;
    horas?: number | null;
    estado?: string | null;
    nombre_adjunto?: string | null;
  },
  /** RPT-S4-T05: acompañante en capacitación (opcional, de la lista de técnicos). */
  p_acompanante?: string | null,
  /** Motivo de esta visita. Sin enviarlo, la base propone lo pendiente de la visita anterior. */
  p_motivo?: string,
): Promise<Resultado<Reporte>> {
  const { data, error } = await supabase().rpc('programar_visita', {
    p_caso,
    p_tecnico,
    p_fecha,
    p_hora,
    p_tecnico_adjunto: p_tecnico_adjunto || null,
  });
  if (error) return fallo(mensaje(error));
  if (p_acompanante) {
    // Función aparte en la base para no cambiar la firma de programar_visita.
    const r = await supabase().rpc('asignar_acompanante', { p_reporte: String(data), p_acompanante });
    if (r.error) return fallo(`La visita se programó, pero no se pudo asignar el acompañante: ${mensaje(r.error)}`);
  }
  if (p_motivo !== undefined) {
    const r = await asignar_motivo(String(data), p_motivo);
    if (!r.ok) return fallo(`La visita se programó, pero no se pudo guardar el motivo: ${r.error}`);
  }
  const reporte = await leerReporte(String(data));
  return reporte ? ok(reporte) : fallo('La visita se programó, pero no se pudo leer. Recarga la página.');
}

/** Coordinador: escribe o corrige el motivo de una visita no cerrada (vacío lo quita). */
export async function asignar_motivo(p_reporte: string, p_motivo: string): Promise<Resultado<true>> {
  const { error } = await supabase().rpc('asignar_motivo', { p_reporte, p_motivo: p_motivo.trim() });
  return error ? fallo(mensaje(error)) : ok(true);
}

export async function reprogramar_visita(
  p_reporte: string,
  p_tecnico: string,
  p_fecha: string,
  p_hora: string,
  p_tecnico_adjunto?: string | null,
): Promise<Resultado<Reporte>> {
  const { error } = await supabase().rpc('reprogramar_visita', {
    p_reporte,
    p_tecnico,
    p_fecha,
    p_hora,
    p_tecnico_adjunto: p_tecnico_adjunto || null,
  });
  if (error) return fallo(mensaje(error));
  const reporte = await leerReporte(p_reporte);
  return reporte ? ok(reporte) : fallo('La visita se reprogramó, pero no se pudo leer. Recarga la página.');
}

export async function agenda_tecnico(p_tecnico: string, p_fecha: string): Promise<VisitaAgenda[]> {
  if (!p_tecnico || !p_fecha || !tieneRol('superadmin', 'gerente', 'coordinador')) return [];
  const { data } = await supabase()
    .from('reportes')
    .select('id, caso_id, tecnico_id, hora_programada, caso:casos!reportes_caso_id_fkey(numero, cliente:clientes!casos_cliente_id_fkey(razon_social))')
    .eq('fecha_programada', p_fecha)
    .or(`tecnico_id.eq.${p_tecnico},tecnico_adjunto_id.eq.${p_tecnico}`)
    .order('hora_programada');
  return ((data ?? []) as Record<string, unknown>[]).map((r) => {
    const caso = (r.caso ?? {}) as { numero?: string; cliente?: { razon_social?: string } | null };
    return {
      id: String(r.id),
      caso_id: String(r.caso_id),
      numero_caso: caso.numero ?? '',
      cliente_razon_social: caso.cliente?.razon_social ?? '',
      hora_programada: hora(r.hora_programada as string | null),
      como: r.tecnico_id === p_tecnico ? 'tecnico' : 'adjunto',
    };
  });
}


async function llamar(funcion: string, parametros: Record<string, unknown>): Promise<Resultado<true>> {
  const { error } = await supabase().rpc(funcion, parametros);
  return error ? fallo(mensaje(error)) : ok(true);
}

export async function poner_en_espera(p_caso: string, p_motivo: string, p_comentario?: string | null): Promise<Resultado<true>> {
  return llamar('poner_en_espera', { p_caso, p_motivo, p_comentario: p_comentario?.trim() || null });
}

/** RPT-S7-T01: la coordinadora elige el estado del caso. En espera exige motivo. */
export async function cambiar_estado_caso(
  p_caso: string,
  p_estado: EstadoDelCaso,
  p_motivo?: string | null,
  p_comentario?: string | null,
): Promise<Resultado<true>> {
  return llamar('cambiar_estado_caso', {
    p_caso,
    p_estado,
    p_motivo: p_motivo || null,
    p_comentario: p_comentario?.trim() || null,
  });
}

export async function registrar_posventa(
  p_caso: string,
  p_resultado: ResultadoPosventa,
  p_comentario?: string | null,
): Promise<Resultado<true>> {
  return llamar('registrar_posventa', { p_caso, p_resultado, p_comentario: p_comentario?.trim() || null });
}

export async function anular_caso(p_caso: string, p_motivo: string): Promise<Resultado<true>> {
  if (!p_motivo.trim()) return fallo('Indica el motivo de la anulación.');
  return llamar('anular_caso', { p_caso, p_motivo: p_motivo.trim() });
}

export async function reabrir_caso(p_caso: string, p_motivo: string): Promise<Resultado<true>> {
  if (!p_motivo.trim()) return fallo('Indica el motivo de la reapertura.');
  return llamar('reabrir_caso', { p_caso, p_motivo: p_motivo.trim() });
}

export async function dentro_plazo_misma_falla(p_caso: string): Promise<boolean> {
  if (!p_caso) return false;
  const { data } = await supabase().rpc('dentro_plazo_misma_falla', { p_caso });
  return data === true;
}

export async function fue_tecnico_del_caso(p_caso: string, p_perfil: string): Promise<boolean> {
  if (!p_caso || !p_perfil) return false;
  const { data } = await supabase().rpc('fue_tecnico_del_caso', { p_caso, p_perfil });
  return data === true;
}

export { aReporte };


/** RPT-S6-T06: el Coordinador edita el caso; cada cambio queda en el historial con su motivo. */
export async function editar_caso(
  p_caso: string,
  p_cambios: Partial<{ contacto_id: string; telefono: string; incidencia: string; prioridad: Prioridad; equipo_id: string; tipo_servicio_id: string }>,
  p_motivo: string,
): Promise<Resultado<{ campo: string; anterior: string | null; nuevo: string | null }[]>> {
  if (!obtenerUsuarioActual()) return fallo('Inicia sesión para continuar.');
  if (p_motivo.trim().length < 5) return fallo('Indica el motivo del cambio.');
  const { data, error } = await supabase().rpc('editar_caso', { p_caso, p_cambios, p_motivo: p_motivo.trim() });
  if (error) return fallo(mensaje(error));
  return ok((data ?? []) as { campo: string; anterior: string | null; nuevo: string | null }[]);
}
