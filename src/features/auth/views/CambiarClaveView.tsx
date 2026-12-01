'use client';

// RPT-S3-T09: cambio de contraseña. Es obligatorio en el primer ingreso
// (perfiles.debe_cambiar_clave): el login y el proxy traen aquí al usuario
// hasta que cambie la clave temporal que le dio el administrador.

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, KeyRound, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { guardarAviso } from '@/components/avisos-sonner';
import { cambiarClave, LARGO_MINIMO_CLAVE, obtenerUsuarioActual } from '@/lib/datos/actions';
import { pantallaInicio } from '@/lib/permisos';
import { AuthFormWrapper } from '../components/AuthFormWrapper';

const CLASE_CAMPO =
  'h-11 min-h-11 md:h-11 px-2.5 text-xs rounded-xl bg-muted/40 border-border/60 focus-visible:border-primary/50 focus-visible:ring-2 focus-visible:ring-primary/10 placeholder:text-muted-foreground/40 transition-all';

export function CambiarClaveView() {
  const router = useRouter();
  const [nueva, setNueva] = useState('');
  const [repetida, setRepetida] = useState('');
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const obligatorio = obtenerUsuarioActual()?.usuario.debe_cambiar_clave === true;

  async function guardar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    if (nueva.length < LARGO_MINIMO_CLAVE) {
      setError(`La contraseña debe tener al menos ${LARGO_MINIMO_CLAVE} caracteres.`);
      return;
    }
    if (nueva !== repetida) {
      setError('Las dos contraseñas no coinciden.');
      return;
    }
    setGuardando(true);
    try {
      const fallo = await cambiarClave(nueva);
      if (fallo) {
        setError(fallo);
        return;
      }
      guardarAviso({ variant: 'success', title: 'Contraseña actualizada', description: 'Ya puedes usar el sistema.' }, true);
      const sesion = obtenerUsuarioActual();
      router.replace(sesion ? pantallaInicio(sesion.rolesVigentes, sesion.empresa.permisos_consulta) : '/login');
    } catch {
      setError('Ocurrió un error inesperado. Intenta de nuevo.');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <AuthFormWrapper>
      <div className="flex flex-col gap-6">
        <div className="space-y-1.5">
          <h2 className="text-2xl font-extrabold text-foreground tracking-tight leading-tight">Cambiar contraseña</h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {obligatorio
              ? 'Entraste con una contraseña temporal. Elige una nueva para continuar.'
              : 'Elige una contraseña nueva.'}
          </p>
        </div>

        <form onSubmit={guardar} className="flex flex-col gap-4" noValidate>
          {error && (
            <div role="alert" className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive">
              <AlertCircle className="size-4 shrink-0" strokeWidth={2} />
              <p className="text-xs font-medium">{error}</p>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="clave-nueva" className="text-xs font-semibold text-foreground/80">
              Contraseña nueva
            </Label>
            <Input
              id="clave-nueva"
              type="password"
              autoComplete="new-password"
              placeholder={`Al menos ${LARGO_MINIMO_CLAVE} caracteres`}
              disabled={guardando}
              value={nueva}
              onChange={(e) => setNueva(e.target.value)}
              className={CLASE_CAMPO}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="clave-repetida" className="text-xs font-semibold text-foreground/80">
              Repite la contraseña
            </Label>
            <Input
              id="clave-repetida"
              type="password"
              autoComplete="new-password"
              disabled={guardando}
              value={repetida}
              onChange={(e) => setRepetida(e.target.value)}
              className={CLASE_CAMPO}
            />
          </div>

          <Button
            type="submit"
            disabled={guardando}
            className="h-11 min-h-11 rounded-xl text-xs font-bold gap-2 mt-2 w-full cursor-pointer"
          >
            {guardando ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Guardando...
              </>
            ) : (
              <>
                <KeyRound className="size-4" strokeWidth={2.5} />
                Guardar contraseña
              </>
            )}
          </Button>
        </form>
      </div>
    </AuthFormWrapper>
  );
}
