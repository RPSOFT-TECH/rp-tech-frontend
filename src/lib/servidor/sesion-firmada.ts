// Cookie de sesión firmada por el servidor.
//
// Antes, el navegador escribía la cookie rptech_session con los roles en JSON
// y el proxy la creía sin comprobar nada: cualquiera podía editarla y entrar a
// pantallas de otro rol. Ahora la escribe solo el servidor (/api/sesion),
// después de validar el token de Supabase y leer los roles de la base, y va
// firmada con HMAC-SHA256 y marcada httpOnly (el JavaScript de la página no la
// lee ni la cambia). El proxy rechaza cualquier cookie sin firma válida o vencida.
//
// Solo para código de servidor (proxy y route handlers): usa node:crypto y el
// secreto SESION_SECRETO, que nunca va al navegador.

import { createHmac, timingSafeEqual } from 'node:crypto';
import type { PermisosConsulta, RolCodigo } from '@/lib/datos-simulados/types';

export const COOKIE_SESION = 'rptech_session';
/** Horas que dura la cookie. Al abrir la app con sesión de Supabase se renueva. */
export const HORAS_SESION = 12;

export interface SesionFirmada {
  usuario: { id: string; email: string; activo: boolean; debe_cambiar_clave: boolean };
  empresa: { id: string; nombre: string; permisos_consulta: PermisosConsulta };
  rolesVigentes: RolCodigo[];
  /** Vencimiento, en milisegundos desde 1970. */
  exp: number;
}

function secreto(): string | null {
  const s = process.env.SESION_SECRETO ?? '';
  // Un secreto corto se adivina: sin uno bueno no se acepta ninguna sesión.
  return s.length >= 32 ? s : null;
}

function firma(datos: string, clave: string): string {
  return createHmac('sha256', clave).update(datos).digest('base64url');
}

/** Devuelve el valor de la cookie (datos.firma) o null si falta el secreto. */
export function firmarSesion(sesion: Omit<SesionFirmada, 'exp'>, ahora = Date.now()): string | null {
  const clave = secreto();
  if (!clave) return null;
  const datos = Buffer.from(JSON.stringify({ ...sesion, exp: ahora + HORAS_SESION * 3_600_000 })).toString('base64url');
  return `${datos}.${firma(datos, clave)}`;
}

/** Devuelve la sesión si la firma es válida y no venció; si no, null. */
export function verificarSesion(valor: string | undefined, ahora = Date.now()): SesionFirmada | null {
  const clave = secreto();
  if (!clave || !valor) return null;
  const partes = valor.split('.');
  if (partes.length !== 2) return null;
  const [datos, recibida] = partes;
  if (!datos || !recibida) return null;
  const esperada = Buffer.from(firma(datos, clave));
  const dada = Buffer.from(recibida);
  if (esperada.length !== dada.length || !timingSafeEqual(esperada, dada)) return null;
  try {
    const sesion = JSON.parse(Buffer.from(datos, 'base64url').toString('utf8')) as SesionFirmada;
    return typeof sesion.exp === 'number' && sesion.exp > ahora ? sesion : null;
  } catch {
    return null;
  }
}
