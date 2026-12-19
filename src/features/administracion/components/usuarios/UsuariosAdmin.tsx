'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { leerSesionEstable, restablecer_clave, usuarios_admin, type UsuarioAdmin } from '@/lib/datos/actions';
import { KeyRound, Plus, Search, ShieldAlert, ShieldCheck, UserCog, Users, Wrench } from 'lucide-react';
import { BotonIcono, FranjaEstado, Panel } from '@/components/panel';
import { AvatarIniciales, Button, DataTable, Modal } from '@/components/ui';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { NOMBRE_ESTADO, NOMBRE_ROL } from '../comun/etiquetas';
import { FormularioUsuario } from './FormularioUsuario';
import { RolesUsuario } from './RolesUsuario';

export function UsuariosAdmin() {
  const sesion = useSyncExternalStore(
    () => () => {},
    leerSesionEstable,
    () => null,
  );
  const esSuper = sesion?.rolesVigentes.includes('superadmin') ?? false;
  const [filas, setFilas] = useState<UsuarioAdmin[]>([]);
  const [alta, setAlta] = useState(false);
  const [temporal, setTemporal] = useState<string | null>(null);
  const [usuarioId, setUsuarioId] = useState<string | null>(null);
  const [marca, setMarca] = useState(0);
  const [busqueda, setBusqueda] = useState('');
  const [claveDe, setClaveDe] = useState<UsuarioAdmin | null>(null);
  const [restableciendo, setRestableciendo] = useState(false);
  const [errorClave, setErrorClave] = useState<string | null>(null);
  const seleccionado = filas.find((fila) => fila.id === usuarioId) ?? null;
  // Nadie restablece su propia clave aquí; el Gerente no toca la de un superadmin.
  const puedeRestablecerA = (u: UsuarioAdmin | null) => !!u && u.id !== sesion?.usuario.id && (esSuper || !u.roles.some((r) => r.codigo === 'superadmin'));
  const puedeRestablecer = puedeRestablecerA(seleccionado);

  const restablecer = async () => {
    if (!claveDe) return;
    setRestableciendo(true);
    setErrorClave(null);
    const r = await restablecer_clave(claveDe.id);
    setRestableciendo(false);
    setClaveDe(null);
    if (r.ok) setTemporal(r.datos.password_temporal);
    else setErrorClave(r.error);
  };

  useEffect(() => {
    let vigente = true;
    usuarios_admin().then((datos) => {
      if (vigente) setFilas(datos);
    });
    return () => {
      vigente = false;
    };
  }, [marca, alta]);

  const rolesDe = (fila: UsuarioAdmin) => (esSuper ? fila.roles : fila.roles.filter((rol) => rol.codigo !== 'superadmin'));
  const texto = busqueda.trim().toLowerCase();
  const visibles = texto ? filas.filter((fila) => `${fila.nombre_completo} ${fila.email}`.toLowerCase().includes(texto)) : filas;
  const vigencia = (rol: UsuarioAdmin['roles'][number]) =>
    rol.estado === 'vigente'
      ? rol.hasta
        ? `hasta ${rol.hasta.split('-').reverse().join('/')}`
        : 'sin fecha de fin'
      : rol.estado === 'futuro'
        ? `desde ${rol.desde.split('-').reverse().join('/')}`
        : NOMBRE_ESTADO[rol.estado].toLowerCase();

  const vigentes = (fila: UsuarioAdmin) => rolesDe(fila).filter((rol) => rol.estado === 'vigente');
  const sinRol = filas.filter((fila) => fila.activo && vigentes(fila).length === 0).length;
  const tecnicos = filas.filter((fila) => vigentes(fila).some((rol) => rol.codigo === 'tecnico')).length;

  return (
    <div className="space-y-4">
      <FranjaEstado
        datos={[
          { etiqueta: 'Usuarios', valor: filas.length, detalle: 'En la empresa', icono: <Users /> },
          { etiqueta: 'Activos', valor: filas.filter((f) => f.activo).length, detalle: 'Pueden entrar', icono: <ShieldCheck />, tono: 'exito' },
          {
            etiqueta: 'Sin rol vigente',
            valor: sinRol,
            detalle: sinRol > 0 ? 'No ven ningún menú' : 'Todos con acceso',
            icono: <ShieldAlert />,
            tono: sinRol > 0 ? 'peligro' : 'neutro',
          },
          { etiqueta: 'Técnicos', valor: tecnicos, detalle: 'Con rol vigente', icono: <Wrench /> },
        ]}
      />
      {errorClave && !claveDe ? (
        <p role="alert" className="text-sm text-destructive">
          {errorClave}
        </p>
      ) : null}
      <Panel titulo="Usuarios y roles" icono={<UserCog />} descripcion="Toca un usuario para ver y cambiar sus roles, su vigencia y su TV." sinRelleno>
        <div className="flex flex-col gap-2 border-b border-border bg-muted/30 px-4 py-3 sm:flex-row sm:items-center">
          <label className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por nombre o correo"
              aria-label="Buscar usuario"
              className="h-11 w-full rounded-lg border border-input bg-card pr-3 pl-9 text-sm outline-none focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/20 md:h-10"
            />
          </label>
          <Button type="button" className="h-11 gap-1.5 sm:ml-auto md:h-10" onClick={() => setAlta(true)}>
            <Plus className="size-4" />
            Nuevo usuario
          </Button>
        </div>
        <DataTable
          className="h-auto"
          datos={visibles}
          claveFila={(fila) => fila.id}
          textoVacio={texto ? 'Ningún usuario coincide con la búsqueda.' : 'No hay usuarios en la empresa.'}
          onFilaClick={(fila) => setUsuarioId(fila.id)}
          columnas={[
            {
              clave: 'nombre',
              encabezado: 'Usuario',
              render: (fila) => (
                <div className="flex items-center gap-3">
                  <AvatarIniciales nombre={fila.nombre_completo} />
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{fila.nombre_completo}</p>
                    <p className="truncate text-xs text-muted-foreground">{fila.email}</p>
                  </div>
                </div>
              ),
            },
            { clave: 'telefono', encabezado: 'Teléfono', render: (fila) => fila.telefono || '—' },
            {
              clave: 'roles',
              encabezado: 'Roles y vigencia',
              render: (fila) => {
                const todos = rolesDe(fila);
                // Los vencidos ya no dan acceso: se resumen en una etiqueta (el detalle está al abrir el usuario).
                const roles = todos.filter((rol) => rol.estado !== 'vencido');
                const vencidos = todos.length - roles.length;
                if (todos.length === 0) return <span className="text-muted-foreground">Sin roles</span>;
                return (
                  <div className="flex flex-wrap gap-1.5">
                    {roles.length === 0 ? <span className="text-xs font-semibold text-destructive">Sin rol vigente</span> : null}
                    {roles.map((rol) => (
                      <span
                        key={rol.id}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold',
                          rol.estado === 'vigente' ? 'border-primary/25 bg-accent text-accent-foreground' : 'border-border bg-muted text-muted-foreground',
                        )}
                      >
                        {NOMBRE_ROL[rol.codigo]}
                        {rol.codigo === 'pantalla' ? (
                          <span className={cn('font-semibold', !fila.tv && 'text-destructive')}>· {fila.tv ?? 'sin TV'}</span>
                        ) : null}
                        <span className="font-normal opacity-80">{vigencia(rol)}</span>
                      </span>
                    ))}
                    {vencidos > 0 ? (
                      <span className="inline-flex items-center rounded-md border border-dashed border-border px-2 py-0.5 text-xs text-muted-foreground">
                        {vencidos} vencido{vencidos === 1 ? '' : 's'}
                      </span>
                    ) : null}
                  </div>
                );
              },
            },
            {
              clave: 'activo',
              encabezado: 'Estado',
              render: (fila) => (
                <span
                  className={cn(
                    'inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold',
                    fila.activo ? 'bg-estado-ok text-estado-ok-fg' : 'bg-estado-anu text-estado-anu-fg',
                  )}
                >
                  {fila.activo ? 'Activo' : 'Inactivo'}
                </span>
              ),
            },
            {
              clave: 'acciones',
              encabezado: <span className="sr-only">Acciones</span>,
              render: (fila) => (
                // Los botones no abren el panel de la fila.
                <span className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                  <BotonIcono etiqueta={`Roles de ${fila.nombre_completo}`} onClick={() => setUsuarioId(fila.id)}>
                    <UserCog />
                  </BotonIcono>
                  {puedeRestablecerA(fila) && (
                    <BotonIcono etiqueta={`Restablecer contraseña de ${fila.nombre_completo}`} onClick={() => setClaveDe(fila)}>
                      <KeyRound />
                    </BotonIcono>
                  )}
                </span>
              ),
            },
          ]}
        />
      </Panel>
      <Modal abierto={alta} onCerrar={() => setAlta(false)} titulo="Nuevo usuario" tamano="lg">
        {alta ? (
          <FormularioUsuario
            onCerrar={() => setAlta(false)}
            onCreado={(clave) => {
              if (clave) setTemporal(clave);
              setMarca((valor) => valor + 1);
            }}
          />
        ) : null}
      </Modal>
      <Modal abierto={!!temporal} onCerrar={() => setTemporal(null)} titulo="Contraseña temporal" descripcion="Se muestra una sola vez.">
        <p className="font-mono text-lg text-foreground break-all">{temporal}</p>
        <div className="flex justify-end mt-4">
          <Button type="button" className="min-h-11" onClick={() => setTemporal(null)}>
            Entendido
          </Button>
        </div>
      </Modal>
      <Modal
        abierto={!!claveDe}
        onCerrar={() => setClaveDe(null)}
        titulo="Restablecer contraseña"
        descripcion={claveDe ? `${claveDe.nombre_completo} (${claveDe.email}) no podrá entrar con su contraseña actual.` : undefined}
      >
        <div className="mt-2 flex justify-end gap-2">
          <Button type="button" variant="outline" className="min-h-11" onClick={() => setClaveDe(null)}>
            Cancelar
          </Button>
          <Button type="button" className="min-h-11" disabled={restableciendo} onClick={() => void restablecer()}>
            {restableciendo ? 'Restableciendo...' : 'Restablecer'}
          </Button>
        </div>
      </Modal>
      <Sheet open={!!seleccionado} onOpenChange={(abrir) => !abrir && setUsuarioId(null)}>
        <SheetContent side="right" className="w-full gap-0 overflow-y-auto bg-card p-6 sm:max-w-md">
          <SheetTitle className="mb-4 text-lg">Usuario y roles</SheetTitle>
          {puedeRestablecer ? (
            <div className="mb-4 rounded-lg border border-border p-3">
              <p className="text-sm font-semibold text-foreground">Contraseña</p>
              <p className="mb-2 text-xs text-muted-foreground">Genera una contraseña temporal. La persona tendrá que cambiarla al entrar.</p>
              {errorClave ? <p className="mb-2 text-xs text-destructive">{errorClave}</p> : null}
              <Button type="button" variant="outline" className="h-10 gap-1.5" onClick={() => setClaveDe(seleccionado)}>
                <KeyRound className="size-4" />
                Restablecer contraseña
              </Button>
            </div>
          ) : null}
          {seleccionado ? <RolesUsuario usuario={seleccionado} onCambio={() => setMarca((valor) => valor + 1)} /> : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}
