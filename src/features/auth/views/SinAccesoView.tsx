'use client';

import { useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/button';
import { leerSesionEstable, limpiarSesion, logout, suscribirSesion } from '@/lib/datos/actions';

export function SinAccesoView() {
  const sesion = useSyncExternalStore(suscribirSesion, leerSesionEstable, () => null);
  const [saliendo, setSaliendo] = useState(false);
  // El usuario de una TV de SIMON (rol pantalla) no tiene pantallas en RP-TECH.
  const esPantalla = sesion?.rolesVigentes.length === 1 && sesion.rolesVigentes[0] === 'pantalla';

  // Hay que cerrar la sesión: con la sesión abierta, /login vuelve a mandar aquí.
  const salir = async () => {
    setSaliendo(true);
    try {
      await logout();
    } finally {
      limpiarSesion();
      window.location.replace('/login?salida=1');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm text-center space-y-6">
        <h1 className="text-2xl font-bold text-foreground">Sin acceso</h1>
        <p className="text-muted-foreground">
          {esPantalla
            ? 'Este usuario es de una TV de SIMON: sirve para la pantalla de SIMON, no para entrar a RP-TECH.'
            : 'Tu usuario no tiene un rol vigente. Pide al gerente que revise tus accesos.'}
        </p>
        <Button type="button" variant="outline" onClick={() => void salir()} disabled={saliendo}>
          {saliendo ? 'Cerrando sesión...' : 'Volver al inicio de sesión'}
        </Button>
      </div>
    </div>
  );
}
