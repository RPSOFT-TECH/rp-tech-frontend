// POST /api/sesion: el navegador manda su token de Supabase y el servidor
// responde con la cookie de sesión firmada. Los roles se leen aquí, en el
// servidor y con el token del propio usuario (las políticas RLS deciden qué
// puede ver), así que el navegador no puede inventarlos.
// DELETE /api/sesion: borra la cookie al cerrar sesión.

import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { hoyLima } from '@/lib/datos-simulados/fecha';
import type { PermisosConsulta, RolCodigo } from '@/lib/datos-simulados/types';
import { COOKIE_SESION, HORAS_SESION, firmarSesion } from '@/lib/servidor/sesion-firmada';

interface FilaRol {
  desde: string;
  hasta: string | null;
  roles: { codigo: RolCodigo; activo: boolean } | null;
}

const SIN_PERMISOS: PermisosConsulta = { casos: false, reportes: false, clientes: false };

function opcionesCookie(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge,
  };
}

export async function POST(request: Request) {
  // Defensa extra: solo desde la propia app (el navegador manda Origin en POST).
  const origen = request.headers.get('origin');
  if (origen && origen !== new URL(request.url).origin) {
    return NextResponse.json({ error: 'Origen no permitido' }, { status: 403 });
  }
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  const clavePublica = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
  // Un token de Supabase es un JWT (tres partes): lo demás se descarta sin
  // llamar a Supabase.
  if (!token || token.split('.').length !== 3 || !url || !clavePublica) {
    return NextResponse.json({ error: 'Sin sesión' }, { status: 401 });
  }

  const sb = createClient(url, clavePublica, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: usuario, error } = await sb.auth.getUser(token);
  if (error || !usuario.user) return NextResponse.json({ error: 'Sesión no válida' }, { status: 401 });

  const id = usuario.user.id;
  const [rPerfil, rRoles] = await Promise.all([
    sb.from('perfiles').select('*').eq('id', id).maybeSingle(),
    sb.from('usuario_roles').select('desde, hasta, roles(codigo, activo)').eq('perfil_id', id),
  ]);
  const rEmpresa = rPerfil.data
    ? await sb.from('empresas').select('id, nombre, permisos_consulta').eq('id', rPerfil.data.empresa_id).maybeSingle()
    : { data: null, error: null };
  // Si la base falla, no se firma una sesión "sin roles" que pisaría la buena
  // y dejaría fuera a un usuario legítimo: se responde 503 y la cookie actual
  // se queda como está.
  if (rPerfil.error || rRoles.error || rEmpresa.error) {
    return NextResponse.json({ error: 'Intenta de nuevo en unos segundos' }, { status: 503 });
  }
  const perfil = rPerfil.data as
    | { empresa_id: string; activo: boolean; debe_cambiar_clave?: boolean }
    | null;
  const filas = rRoles.data;
  const empresa = rEmpresa.data;

  // Misma regla que tiene_rol() en la base: vigente según la fecha de Lima.
  const dia = hoyLima();
  const roles = [
    ...new Set(
      ((filas ?? []) as unknown as FilaRol[])
        .filter((f) => f.roles?.activo && f.desde <= dia && (!f.hasta || f.hasta >= dia))
        .map((f) => f.roles!.codigo),
    ),
  ];

  const valor = firmarSesion({
    usuario: {
      id,
      email: usuario.user.email ?? '',
      activo: perfil?.activo === true,
      // Si la columna aún no existe en la base, no se bloquea a nadie.
      debe_cambiar_clave: perfil?.debe_cambiar_clave === true,
    },
    empresa: {
      id: empresa?.id ?? '',
      nombre: empresa?.nombre ?? '',
      permisos_consulta: (empresa?.permisos_consulta as PermisosConsulta | null) ?? SIN_PERMISOS,
    },
    rolesVigentes: perfil?.activo ? roles : [],
  });
  if (!valor) {
    // El detalle solo en el registro del servidor, no al navegador.
    console.error('No se puede firmar la sesión: falta SESION_SECRETO (32 caracteres o más).');
    return NextResponse.json({ error: 'No se pudo iniciar la sesión' }, { status: 500 });
  }

  const respuesta = NextResponse.json({ ok: true });
  respuesta.cookies.set(COOKIE_SESION, valor, opcionesCookie(HORAS_SESION * 3600));
  return respuesta;
}

export async function DELETE() {
  const respuesta = NextResponse.json({ ok: true });
  respuesta.cookies.set(COOKIE_SESION, '', opcionesCookie(0));
  return respuesta;
}
