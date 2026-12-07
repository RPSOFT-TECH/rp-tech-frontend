'use client';

// Roles de un usuario con su vigencia.
// - Vigente: editar fechas (ampliar, acortar o dejar sin fin) y quitar desde hoy.
// - Futuro (aún no empieza): editar fechas y eliminar.
// - Vencido: renovar (nueva fecha de fin o sin fin). Quitarlo no tiene sentido:
//   ya no da acceso.

import { useState } from 'react';
import { toast } from 'sonner';
import {
  asignar_rol,
  cambiar_vigencia,
  hoyLima,
  quitar_rol,
  roles_asignables,
  vincular_tv,
  type RolCodigo,
  type UsuarioAdmin,
} from '@/lib/datos/actions';
import { AvatarIniciales, Button, CustomSelect, SelectorFecha } from '@/components/ui';
import { cn } from '@/lib/utils';
import { NOMBRE_ESTADO, NOMBRE_ROL } from '../comun/etiquetas';
import { CampoTv } from './CampoTv';

type Asignacion = UsuarioAdmin['roles'][number];
const fecha = (f: string) => f.split('-').reverse().join('/');

const TONO: Record<Asignacion['estado'], string> = {
  vigente: 'bg-estado-ok text-estado-ok-fg',
  futuro: 'bg-estado-prog text-estado-prog-fg',
  vencido: 'bg-estado-anu text-estado-anu-fg',
  inactivo: 'bg-estado-anu text-estado-anu-fg',
};

// Fechas de una asignación con la opción "Sin fecha de fin".
function Fechas({
  desde,
  hasta,
  sinFin,
  onDesde,
  onHasta,
  onSinFin,
  desdeFijo,
}: {
  desde: string;
  hasta: string;
  sinFin: boolean;
  onDesde: (v: string) => void;
  onHasta: (v: string) => void;
  onSinFin: (v: boolean) => void;
  desdeFijo?: boolean;
}) {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {desdeFijo ? (
          <div className="space-y-1 text-sm">
            <span className="font-medium">Desde</span>
            <p className="flex h-10 items-center rounded-lg border border-border bg-muted/40 px-3 tabular-nums text-muted-foreground">{fecha(desde)}</p>
          </div>
        ) : (
          <SelectorFecha label="Desde" value={desde} onChange={onDesde} />
        )}
        {sinFin ? (
          <div className="space-y-1 text-sm">
            <span className="font-medium">Hasta</span>
            <p className="flex h-10 items-center rounded-lg border border-border bg-muted/40 px-3 text-muted-foreground">Sin fecha de fin</p>
          </div>
        ) : (
          <SelectorFecha label="Hasta" value={hasta} onChange={onHasta} placeholder="Elige la fecha de fin" />
        )}
      </div>
      <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm">
        <input type="checkbox" checked={sinFin} onChange={(e) => onSinFin(e.target.checked)} className="size-4 accent-primary" />
        Sin fecha de fin (indefinido)
      </label>
    </div>
  );
}

function FilaRol({ rol, onCambio }: { rol: Asignacion; onCambio: () => void }) {
  const hoy = hoyLima();
  const [editando, setEditando] = useState(false);
  const [desde, setDesde] = useState(rol.desde);
  const [hasta, setHasta] = useState(rol.hasta && rol.hasta >= hoy ? rol.hasta : '');
  const vencido = rol.estado === 'vencido';
  // Al renovar un rol vencido se propone dejarlo sin fecha de fin.
  const [sinFin, setSinFin] = useState(vencido || !rol.hasta);
  const [trabajando, setTrabajando] = useState(false);

  const abrir = () => {
    setDesde(rol.desde);
    // La fecha de fin propuesta es la actual si aún no pasó.
    setHasta(rol.hasta && rol.hasta >= hoy ? rol.hasta : '');
    setSinFin(vencido || !rol.hasta);
    setEditando(true);
  };

  const guardar = async () => {
    if (!sinFin && !hasta) {
      toast.error('Elige la fecha de fin o marca «Sin fecha de fin».');
      return;
    }
    setTrabajando(true);
    const resultado = await cambiar_vigencia(rol.id, desde, sinFin ? null : hasta);
    setTrabajando(false);
    if (!resultado.ok) {
      toast.error(resultado.error);
      return;
    }
    toast.success(
      `${vencido ? 'Rol renovado' : 'Vigencia actualizada'}: ${sinFin ? 'sin fecha de fin' : `hasta el ${fecha(hasta)}`}`,
    );
    setEditando(false);
    onCambio();
  };

  const quitar = async () => {
    setTrabajando(true);
    const resultado = await quitar_rol(rol.id);
    setTrabajando(false);
    if (!resultado.ok) {
      toast.error(resultado.error);
      return;
    }
    toast.success(resultado.datos === 'borrado' ? 'Rol eliminado' : 'Rol quitado: dejó de aplicar desde hoy');
    onCambio();
  };

  return (
    <li className="rounded-lg border border-border p-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 text-sm">
          <p className="flex flex-wrap items-center gap-2 font-medium text-foreground">
            {NOMBRE_ROL[rol.codigo]}
            <span className={cn('inline-flex h-5 items-center rounded-full px-2 text-xs font-semibold', TONO[rol.estado])}>
              {NOMBRE_ESTADO[rol.estado]}
            </span>
          </p>
          <p className="text-xs text-muted-foreground tabular-nums">
            {fecha(rol.desde)} {rol.hasta ? `al ${fecha(rol.hasta)}` : 'en adelante (sin fecha de fin)'}
          </p>
        </div>
        {!editando ? (
          <div className="flex shrink-0 gap-2">
            {rol.estado !== 'inactivo' ? (
              <Button type="button" variant={vencido ? 'default' : 'outline'} className="min-h-10" onClick={abrir} disabled={trabajando}>
                {vencido ? 'Renovar' : 'Editar fechas'}
              </Button>
            ) : null}
            {!vencido ? (
              <Button
                type="button"
                variant="outline"
                className="min-h-10 text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => void quitar()}
                disabled={trabajando}
              >
                {rol.estado === 'futuro' ? 'Eliminar' : 'Quitar'}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
      {editando ? (
        <div className="mt-3 space-y-3 border-t border-border pt-3">
          <Fechas
            desde={desde}
            hasta={hasta}
            sinFin={sinFin}
            onDesde={setDesde}
            onHasta={setHasta}
            onSinFin={setSinFin}
            // Si el rol ya empezó, su inicio no cambia: es historial.
            desdeFijo={rol.desde <= hoy}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" className="min-h-10" onClick={() => setEditando(false)} disabled={trabajando}>
              Cancelar
            </Button>
            <Button type="button" className="min-h-10" onClick={() => void guardar()} disabled={trabajando}>
              {vencido ? 'Renovar rol' : 'Guardar fechas'}
            </Button>
          </div>
        </div>
      ) : null}
    </li>
  );
}

// TV de SIMON de un usuario con rol Pantalla: cambiarla o quitarla.
function TvDeUsuario({ usuario, onCambio }: { usuario: UsuarioAdmin; onCambio: () => void }) {
  const [tv, setTv] = useState(usuario.tv ?? '');
  const [trabajando, setTrabajando] = useState(false);

  const vincular = async () => {
    if (!tv.trim()) {
      toast.error('Escribe la TV de SIMON.');
      return;
    }
    setTrabajando(true);
    const resultado = await vincular_tv(tv, usuario.id);
    setTrabajando(false);
    if (!resultado.ok) {
      toast.error(resultado.error);
      return;
    }
    const { codigo, antes_en } = resultado.datos;
    toast.success(antes_en ? `Movido de ${antes_en} a ${codigo}` : `Vinculado a ${codigo}`);
    onCambio();
  };

  const desvincular = async () => {
    if (!usuario.tv) return;
    setTrabajando(true);
    const resultado = await vincular_tv(usuario.tv, null);
    setTrabajando(false);
    if (!resultado.ok) {
      toast.error(resultado.error);
      return;
    }
    toast.success(`${usuario.tv} quedó sin usuario: esa TV deja de mostrar datos`);
    setTv('');
    onCambio();
  };

  return (
    <div className="space-y-2 rounded-lg border border-border p-3">
      <p className="text-sm text-foreground">
        {usuario.tv ? (
          <>
            Vinculado a <span className="font-semibold">{usuario.tv}</span>
          </>
        ) : (
          <span className="font-semibold text-destructive">Sin TV: no muestra nada hasta vincularlo</span>
        )}
      </p>
      <CampoTv value={tv} onChange={setTv} />
      <div className="flex flex-wrap gap-2">
        <Button type="button" className="min-h-10" onClick={() => void vincular()} disabled={trabajando}>
          {usuario.tv ? 'Cambiar de TV' : 'Vincular TV'}
        </Button>
        {usuario.tv ? (
          <Button type="button" variant="outline" className="min-h-10" onClick={() => void desvincular()} disabled={trabajando}>
            Desvincular
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function RolesUsuario({ usuario, onCambio }: { usuario: UsuarioAdmin; onCambio: () => void }) {
  const [opciones] = useState(() => roles_asignables());
  const [codigo, setCodigo] = useState<RolCodigo | ''>('');
  const [desde, setDesde] = useState(() => hoyLima());
  const [hasta, setHasta] = useState('');
  const [sinFin, setSinFin] = useState(true);
  const veSuperadmin = opciones.includes('superadmin');
  const roles = veSuperadmin ? usuario.roles : usuario.roles.filter((rol) => rol.codigo !== 'superadmin');
  // Primero lo que da acceso hoy, luego lo que viene, al final lo vencido.
  const orden: Record<Asignacion['estado'], number> = { vigente: 0, futuro: 1, inactivo: 2, vencido: 3 };
  const ordenados = [...roles].sort((a, b) => orden[a.estado] - orden[b.estado] || b.desde.localeCompare(a.desde));
  const esPantalla = usuario.roles.some((rol) => rol.codigo === 'pantalla' && (rol.estado === 'vigente' || rol.estado === 'futuro'));

  const asignar = async () => {
    if (!codigo) {
      toast.error('Elige un rol.');
      return;
    }
    if (!sinFin && !hasta) {
      toast.error('Elige la fecha de fin o marca «Sin fecha de fin».');
      return;
    }
    const resultado = await asignar_rol(usuario.id, codigo, desde, sinFin ? null : hasta);
    if (!resultado.ok) {
      toast.error(resultado.error);
      return;
    }
    toast.success(`Rol asignado ${sinFin ? 'sin fecha de fin' : `hasta el ${fecha(hasta)}`}`);
    setCodigo('');
    setHasta('');
    setSinFin(true);
    onCambio();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 border-b border-border pb-4">
        <AvatarIniciales nombre={usuario.nombre_completo} className="size-10" />
        <div className="min-w-0">
          <p className="font-semibold text-foreground">{usuario.nombre_completo}</p>
          <p className="truncate text-xs text-muted-foreground">{usuario.email}</p>
        </div>
      </div>
      <ul className="space-y-2">
        {ordenados.length === 0 && <li className="text-sm text-muted-foreground">Sin roles visibles.</li>}
        {ordenados.map((rol) => (
          // La clave incluye las fechas: al cambiar, la fila se reinicia con los datos nuevos.
          <FilaRol key={`${rol.id}-${rol.desde}-${rol.hasta}`} rol={rol} onCambio={onCambio} />
        ))}
      </ul>
      {esPantalla ? <TvDeUsuario key={usuario.tv ?? 'sin-tv'} usuario={usuario} onCambio={onCambio} /> : null}
      <form
        className="space-y-3 border-t border-border pt-3"
        onSubmit={(e) => {
          e.preventDefault();
          void asignar();
        }}
      >
        <p className="text-sm font-medium text-foreground">Asignar rol</p>
        <CustomSelect
          value={codigo}
          onChange={(valor) => setCodigo(valor as RolCodigo | '')}
          placeholder="Elige un rol"
          options={opciones.map((opcion) => ({ value: opcion, label: NOMBRE_ROL[opcion] }))}
        />
        <Fechas desde={desde} hasta={hasta} sinFin={sinFin} onDesde={setDesde} onHasta={setHasta} onSinFin={setSinFin} />
        <Button type="submit" className="min-h-11">
          Asignar rol
        </Button>
      </form>
    </div>
  );
}
