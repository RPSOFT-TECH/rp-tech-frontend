// RPT-S4-T11: conformidad a distancia para servicios remotos.
// El técnico crea un enlace (vence a las 48 h) y lo copia o lo envía por
// correo; el cliente lo abre sin cuenta, lee el reporte y firma.
// Backend: crear_conformidad_remota y la función "conformidad".

import { supabase } from './cliente';
import { fallo, mensaje, ok } from './base';
import type { Resultado } from '../datos-simulados/types';

export interface ResumenConformidad {
  empresa: string;
  cliente: string | null;
  numero_caso: string;
  numero_reporte: string | null;
  equipo: string | null;
  incidencia: string | null;
  tecnico: string | null;
  procedimiento: string | null;
  conclusion: string | null;
  recomendaciones: string | null;
  resultado: 'resuelto' | 'parcial' | 'pendiente';
  requerimiento: string | null;
  repuestos: { codigo: string | null; descripcion: string; cantidad: number; tipo: string }[];
  vence_en: string;
}

/** Enlace público que se comparte con el cliente. */
export function enlaceConformidad(token: string): string {
  return `${window.location.origin}/conformidad/${token}`;
}

export async function crearConformidadRemota(
  reporteId: string,
  resultado: string,
  requerimiento: string | null,
): Promise<Resultado<string>> {
  const { data, error } = await supabase().rpc('crear_conformidad_remota', {
    p_reporte: reporteId,
    p_resultado: resultado,
    p_requerimiento: requerimiento,
  });
  return error ? fallo(mensaje(error)) : ok(String(data));
}

export async function enviarEnlacePorCorreo(reporteId: string, enlace: string): Promise<Resultado<string>> {
  const { data, error } = await supabase().functions.invoke('conformidad', {
    body: { accion: 'enviar', reporte_id: reporteId, enlace },
  });
  if (error) {
    // La función responde el motivo en el cuerpo (p. ej. "el cliente no tiene correo").
    const detalle = await (error as { context?: Response }).context?.json?.().catch(() => null);
    return fallo(detalle?.detalle || detalle?.error || 'No se pudo enviar el correo.');
  }
  return ok(String((data as { destino?: string })?.destino ?? ''));
}

// La página del cliente no tiene sesión: llama a la función pública con la
// clave publicable, que no da acceso a datos (lo protege el token).
async function llamarPublica(cuerpo: Record<string, unknown>): Promise<{ status: number; datos: Record<string, unknown> }> {
  const url = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/conformidad`;
  const clave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: clave },
    body: JSON.stringify(cuerpo),
  });
  return { status: r.status, datos: (await r.json().catch(() => ({}))) as Record<string, unknown> };
}

export async function verConformidad(token: string): Promise<ResumenConformidad | null> {
  const { status, datos } = await llamarPublica({ accion: 'ver', token });
  return status === 200 ? (datos as unknown as ResumenConformidad) : null;
}

export async function firmarConformidad(token: string, nombre: string, firma: string): Promise<string | null> {
  const { status, datos } = await llamarPublica({ accion: 'firmar', token, nombre, firma });
  return status === 200 ? null : String(datos.error ?? 'No se pudo registrar la firma.');
}
