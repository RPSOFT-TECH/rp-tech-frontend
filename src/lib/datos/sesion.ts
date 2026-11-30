

import { hoyLima } from '../datos-simulados/fecha';
import type { Empresa, ParametrosEmpresa, Perfil, PermisosConsulta, RolCodigo } from '../datos-simulados/types';
import { supabase } from './cliente';

export interface SesionUsuario {
  usuario: Perfil;
  empresa: Empresa;
  rolesVigentes: RolCodigo[];
}

const CLAVE = 'rptech_session_user';
const COOKIE = 'rptech_session';

let sesionCacheClave: string | null | undefined;
let sesionCache: SesionUsuario | null = null;
let vigilando = false;
const oyentesSesion = new Set<() => void>();

export function suscribirSesion(oyente: () => void): () => void {
  oyentesSesion.add(oyente);
  return () => {
    oyentesSesion.delete(oyente);
  };
}

function publicarSesion(): void {
  oyentesSesion.forEach((oyente) => oyente());
}

function almacenamiento(): Storage | null {
  return (globalThis as { localStorage?: Storage }).localStorage ?? null;
}

function documento(): { cookie: string } | null {
  return (globalThis as { document?: { cookie: string } }).document ?? null;
}

interface FilaRol {
  desde: string;
  hasta: string | null;
  roles: { codigo: RolCodigo; activo: boolean } | null;
}

export function rolesVigentesDe(filas: FilaRol[], dia: string = hoyLima()): RolCodigo[] {
  const codigos = filas
    .filter((f) => f.roles?.activo && f.desde <= dia && (!f.hasta || f.hasta >= dia))
    .map((f) => f.roles!.codigo);
  return [...new Set(codigos)];
}

async function cargarResumen(userId: string, email: string): Promise<SesionUsuario | null> {
  const sb = supabase();
  const [{ data: perfil }, { data: filas }] = await Promise.all([
    sb.from('perfiles').select('id, empresa_id, nombre_completo, email, telefono, activo, debe_cambiar_clave').eq('id', userId).maybeSingle(),
    sb.from('usuario_roles').select('desde, hasta, roles(codigo, activo)').eq('perfil_id', userId),
  ]);
  const roles = rolesVigentesDe((filas ?? []) as unknown as FilaRol[]);
  if (!perfil) {

    return {
      usuario: { id: userId, empresa_id: '', nombre_completo: email, email, telefono: null, activo: true },
      empresa: {
        id: '',
        nombre: '',
        ruc: '',
        activo: true,
        parametros: {} as ParametrosEmpresa,
        permisos_consulta: { casos: false, reportes: false, clientes: false },
      },
      rolesVigentes: [],
    };
  }
  const { data: empresa } = await sb
    .from('empresas')
    .select('id, nombre, ruc, activo, parametros, permisos_consulta')
    .eq('id', perfil.empresa_id)
    .maybeSingle();
  if (!empresa) return null;
  return {
    usuario: perfil as Perfil,
    empresa: {
      ...(empresa as Empresa),
      ruc: empresa.ruc ?? '',
      permisos_consulta: (empresa.permisos_consulta ?? { casos: false, reportes: false, clientes: false }) as PermisosConsulta,
    },
    rolesVigentes: perfil.activo ? roles : [],
  };
}

export async function login(email: string, password: string): Promise<SesionUsuario | null> {
  const sb = supabase();
  const { data, error } = await sb.auth.signInWithPassword({ email: email.toLowerCase().trim(), password });
  if (error || !data.user) return null;
  const resumen = await cargarResumen(data.user.id, data.user.email ?? email);
  if (!resumen) {
    await sb.auth.signOut();
    return null;
  }
  return resumen;
}

export async function refrescarSesion(): Promise<SesionUsuario | null> {
  const { data } = await supabase().auth.getUser();
  if (!data.user) return null;
  const resumen = await cargarResumen(data.user.id, data.user.email ?? '');
  if (resumen) guardarSesion(resumen);
  return resumen;
}

export function leerSesionEstable(): SesionUsuario | null {
  vigilarToken();
  const memoria = almacenamiento();
  if (!memoria) return null;
  const raw = memoria.getItem(CLAVE);
  if (raw === sesionCacheClave) return sesionCache;
  sesionCacheClave = raw;
  if (!raw) {
    sesionCache = null;
    return null;
  }
  try {
    sesionCache = JSON.parse(raw) as SesionUsuario;
  } catch {
    sesionCache = null;
  }
  return sesionCache;
}

export function obtenerUsuarioActual(): SesionUsuario | null {
  return leerSesionEstable();
}

export function guardarSesion(sesion: SesionUsuario): void {
  const memoria = almacenamiento();
  const doc = documento();
  if (!memoria || !doc) return;
  const payload = JSON.stringify(sesion);
  sesionCacheClave = payload;
  sesionCache = sesion;
  memoria.setItem(CLAVE, payload);

  const resumen = {
    usuario: {
      id: sesion.usuario.id,
      email: sesion.usuario.email,
      activo: sesion.usuario.activo,
      debe_cambiar_clave: sesion.usuario.debe_cambiar_clave === true,
    },
    empresa: { id: sesion.empresa.id, nombre: sesion.empresa.nombre, permisos_consulta: sesion.empresa.permisos_consulta },
    rolesVigentes: sesion.rolesVigentes,
  };
  doc.cookie = `${COOKIE}=${encodeURIComponent(JSON.stringify(resumen))}; path=/; SameSite=Lax`;
}

export function limpiarSesion(): void {
  borrarSesionLocal();
  publicarSesion();
}

function borrarSesionLocal(): void {
  sesionCacheClave = null;
  sesionCache = null;
  const memoria = almacenamiento();
  const doc = documento();
  if (!memoria || !doc) return;
  memoria.removeItem(CLAVE);
  doc.cookie = `${COOKIE}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`;
}

/** Mínimo de caracteres de una contraseña nueva (igual que config.toml del backend). */
export const LARGO_MINIMO_CLAVE = 8;

/**
 * RPT-S3-T09: cambia la contraseña del usuario actual y apaga su indicador de
 * cambio obligatorio. Devuelve un mensaje de error o null si salió bien.
 */
export async function cambiarClave(nueva: string): Promise<string | null> {
  if (nueva.length < LARGO_MINIMO_CLAVE) return `La contraseña debe tener al menos ${LARGO_MINIMO_CLAVE} caracteres.`;
  const sb = supabase();
  const { error } = await sb.auth.updateUser({ password: nueva });
  if (error) {
    return /different|same/i.test(error.message)
      ? 'La contraseña nueva debe ser distinta de la actual.'
      : 'No se pudo cambiar la contraseña. Intenta de nuevo.';
  }
  // La clave ya cambió en Auth; si este paso fallara, el usuario solo vería
  // otra vez la pantalla de cambio en su próximo ingreso.
  await sb.rpc('marcar_clave_cambiada');
  await refrescarSesion();
  return null;
}

export async function logout(): Promise<void> {
  try {
    await supabase().auth.signOut();
  } finally {
    borrarSesionLocal();
  }
}

function vigilarToken(): void {
  if (vigilando || typeof window === 'undefined') return;
  vigilando = true;
  const sb = supabase();
  const salir = () => {
    if (!almacenamiento()?.getItem(CLAVE)) return;
    borrarSesionLocal();

    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (!window.location.pathname.startsWith('/login')) window.location.assign('/login');
  };
  sb.auth.getSession().then(({ data }) => {
    if (!data.session) salir();
  });
  sb.auth.onAuthStateChange((evento, sesion) => {
    if (evento === 'SIGNED_OUT' || (!sesion && evento !== 'INITIAL_SESSION')) salir();
  });
}
