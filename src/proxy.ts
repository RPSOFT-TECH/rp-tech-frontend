import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { puedeAcceder, pantallaInicio } from '@/lib/permisos';
import type { PermisosConsulta, RolCodigo } from '@/lib/datos-simulados/types';

interface SesionPayload {
  usuario: { id: string; email: string; activo: boolean; debe_cambiar_clave?: boolean };
  empresa: { id: string; nombre: string; permisos_consulta?: PermisosConsulta };
  rolesVigentes: RolCodigo[];
}

const RUTAS_PRIVADAS = ['/casos', '/mis-servicios', '/administracion', '/agenda', '/historico'];

function esRutaPrivada(pathname: string): boolean {
  return RUTAS_PRIVADAS.some((ruta) => pathname === ruta || pathname.startsWith(`${ruta}/`));
}

function permisosDe(sesion: SesionPayload): PermisosConsulta {
  return sesion.empresa.permisos_consulta ?? { casos: false, reportes: false, clientes: false };
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === '/') return NextResponse.redirect(new URL('/login', request.url));

  if (pathname === '/login' && request.nextUrl.searchParams.get('salida') === '1') {
    const respuesta = NextResponse.next();
    respuesta.cookies.set('rptech_session', '', {
      path: '/',
      maxAge: 0,
      sameSite: 'lax',
      httpOnly: false,
    });
    return respuesta;
  }

  let sesion: SesionPayload | null = null;
  const cookie = request.cookies.get('rptech_session');
  if (cookie?.value) {
    try {
      sesion = JSON.parse(decodeURIComponent(cookie.value)) as SesionPayload;
    } catch {
      sesion = null;
    }
  }

  if (pathname === '/login' && sesion && sesion.rolesVigentes.length > 0) {
    const destino = request.nextUrl.clone();
    destino.pathname = pantallaInicio(sesion.rolesVigentes, permisosDe(sesion));
    destino.search = '';
    return NextResponse.redirect(destino);
  }

  if (pathname === '/cambiar-clave' && !sesion) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  if (esRutaPrivada(pathname)) {
    if (!sesion || !sesion.usuario.activo) {
      return NextResponse.redirect(new URL('/login', request.url));
    }
    if (sesion.rolesVigentes.length === 0) {
      return NextResponse.redirect(new URL('/sin-acceso', request.url));
    }
    // RPT-S3-T09: con la clave temporal no se entra al sistema.
    if (sesion.usuario.debe_cambiar_clave) {
      return NextResponse.redirect(new URL('/cambiar-clave', request.url));
    }
    if (!puedeAcceder(sesion.rolesVigentes, pathname, permisosDe(sesion))) {
      return NextResponse.redirect(new URL(pantallaInicio(sesion.rolesVigentes, permisosDe(sesion)), request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
