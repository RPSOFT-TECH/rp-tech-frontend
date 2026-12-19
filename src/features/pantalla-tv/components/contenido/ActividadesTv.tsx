'use client';

// Actividades internas (simon_actividades) y su bitácora de avances
// (simon_actividades_bitacora). La TV muestra el estado y el último avance.

import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ClipboardPlus, History, ListChecks, PauseCircle, Pencil, PlayCircle, Plus, Trash2 } from 'lucide-react';
import { Modal } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { CustomSelect } from '@/components/ui/custom-select';
import { obtenerUsuarioActual } from '@/lib/datos/actions';
import { AvisoError, BotonIcono, Chip, Esqueleto, EstadoVacio, FranjaEstado, Panel, fechaHora, type Tono } from '@/components/panel';
import { ConfirmarBorrado } from '@/components/panel/ConfirmarBorrado';
import {
  ACCIONES_BITACORA,
  ESTADOS_ACTIVIDAD,
  actividades,
  borrarActividad,
  catalogosTv,
  guardarActividad,
  registrarAvance,
  type AccionBitacora,
  type ActividadTv,
  type EstadoActividad,
  type Opcion,
} from '@/lib/datos/simon';
import { useLista } from './useLista';

const NOMBRE_ESTADO: Record<EstadoActividad, string> = {
  asignada: 'Asignada',
  iniciado: 'Iniciada',
  en_curso: 'En curso',
  pausada_por_servicio: 'Pausada por servicio',
  bloqueada: 'Bloqueada',
  lista_para_revision: 'Lista para revisión',
  validada: 'Validada',
  cancelado: 'Cancelada',
};
const NOMBRE_ACCION: Record<AccionBitacora, string> = {
  inicio: 'Inicio',
  avance: 'Avance',
  pausa: 'Pausa',
  retoma: 'Retoma',
  bloqueo: 'Bloqueo',
  entrega: 'Entrega',
  validacion: 'Validación',
};
const NUEVA: ActividadTv = {
  id: null,
  persona_id: null,
  titulo: '',
  estado: 'asignada',
  siguiente_paso: null,
};

const TONO_ESTADO: Record<EstadoActividad, Tono> = {
  asignada: 'neutro',
  iniciado: 'info',
  en_curso: 'info',
  pausada_por_servicio: 'alerta',
  bloqueada: 'peligro',
  lista_para_revision: 'exito',
  validada: 'exito',
  cancelado: 'neutro',
};
const COLS = 'md:grid-cols-[7rem_minmax(0,1.4fr)_10.5rem_minmax(0,1.2fr)_auto]';

export function ActividadesTv() {
  const leer = useCallback(() => actividades(), []);
  const { datos, error, setError, ocupado, ejecutar, recargar } = useLista(leer);
  const [personas, setPersonas] = useState<Opcion[]>([]);
  const [editando, setEditando] = useState<ActividadTv | null>(null);
  const [avance, setAvance] = useState<ActividadTv | null>(null);
  const [borrando, setBorrando] = useState<ActividadTv | null>(null);
  const [verBitacora, setVerBitacora] = useState(false);
  useEffect(() => {
    catalogosTv().then((r) => r.ok && setPersonas(r.datos.personas));
  }, []);
  const abrir = (fn: () => void) => {
    setError(null);
    fn();
  };
  const persona = (id: string | null) => personas.find((p) => p.id === id)?.nombre ?? null;
  const lista = datos?.actividades ?? [];
  const cuenta = (...e: EstadoActividad[]) => lista.filter((a) => e.includes(a.estado)).length;

  return (
    <div className="space-y-4">
      <FranjaEstado
        titulo={
          <>
            <ListChecks />
            <span>Resumen de actividades</span>
          </>
        }
        datos={[
          {
            etiqueta: 'En curso',
            valor: cuenta('en_curso', 'iniciado'),
            detalle: 'Actividades activas',
            icono: <PlayCircle />,
            tono: 'info',
          },
          {
            etiqueta: 'Pausadas por servicio',
            valor: cuenta('pausada_por_servicio', 'bloqueada'),
            detalle: 'Esperan retomar',
            icono: <PauseCircle />,
            tono: 'alerta',
          },
          {
            etiqueta: 'Listas para revisión',
            valor: cuenta('lista_para_revision'),
            detalle: 'Pendientes de validar',
            icono: <CheckCircle2 />,
            tono: 'exito',
          },
        ]}
      />
      <Panel
        titulo="Actividades internas"
        icono={<ListChecks />}
        descripcion="Las vigentes salen en la TV. Cada avance queda en la bitácora."
        sinRelleno
        acciones={
          <Button type="button" className="min-h-11 sm:min-h-9" onClick={() => abrir(() => setEditando(NUEVA))}>
            <Plus className="size-4" /> Nueva actividad
          </Button>
        }
      >
        {!editando && !avance && !borrando && <AvisoError texto={error} />}
        {!datos ? (
          !error && <Esqueleto filas={4} />
        ) : lista.length === 0 ? (
          <EstadoVacio
            icono={<ListChecks />}
            titulo="Sin actividades internas"
            descripcion="Tareas del equipo fuera de los servicios: inventario, guías, demostraciones."
            accion={
              <Button type="button" variant="outline" className="min-h-11 sm:min-h-9" onClick={() => abrir(() => setEditando(NUEVA))}>
                <Plus className="size-4" /> Crear la primera
              </Button>
            }
          />
        ) : (
          <div role="table" aria-label="Actividades internas">
            <div
              role="row"
              className={`hidden gap-3 border-b border-border bg-muted/40 px-4 py-2.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase md:grid ${COLS}`}
            >
              <span role="columnheader">Técnico</span>
              <span role="columnheader">Actividad</span>
              <span role="columnheader">Estado</span>
              <span role="columnheader">Siguiente paso</span>
              <span role="columnheader" className="text-right">
                Acciones
              </span>
            </div>
            {lista.map((a) => {
              const ultimo = datos.bitacora.find((b) => b.actividad_id === a.id);
              return (
                <div
                  key={a.id}
                  role="row"
                  className={`grid grid-cols-1 gap-x-3 gap-y-1 border-b border-border px-4 py-3 text-sm last:border-b-0 hover:bg-muted/30 md:items-center ${COLS}`}
                >
                  <span role="cell" className="text-xs font-medium text-muted-foreground md:text-sm md:text-foreground">
                    {persona(a.persona_id) ?? 'Sin asignar'}
                  </span>
                  <span role="cell" className="min-w-0">
                    <span className="block font-semibold">{a.titulo}</span>
                    {ultimo && (
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {NOMBRE_ACCION[ultimo.accion]} · {ultimo.que_hizo} · {fechaHora(ultimo.creado_en)}
                      </span>
                    )}
                  </span>
                  <span role="cell">
                    <Chip tono={TONO_ESTADO[a.estado]}>{NOMBRE_ESTADO[a.estado]}</Chip>
                  </span>
                  <span role="cell" className="text-sm text-muted-foreground">
                    {a.siguiente_paso || '—'}
                  </span>
                  <span role="cell" className="flex gap-1.5 md:justify-end">
                    {a.estado === 'lista_para_revision' && (
                      <BotonIcono
                        etiqueta="Validar actividad"
                        disabled={ocupado}
                        onClick={() => void ejecutar(() => guardarActividad({ ...a, estado: 'validada' }))}
                      >
                        <CheckCircle2 />
                      </BotonIcono>
                    )}
                    <BotonIcono etiqueta="Registrar avance" onClick={() => abrir(() => setAvance(a))}>
                      <ClipboardPlus />
                    </BotonIcono>
                    <BotonIcono etiqueta="Editar actividad" onClick={() => abrir(() => setEditando(a))}>
                      <Pencil />
                    </BotonIcono>
                    <BotonIcono etiqueta="Borrar actividad" peligro onClick={() => setBorrando(a)}>
                      <Trash2 />
                    </BotonIcono>
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </Panel>
      {datos && datos.bitacora.length > 0 && (
        <Panel
          titulo="Bitácora de avances"
          icono={<History />}
          sinRelleno
          acciones={
            <Button type="button" variant="outline" className="min-h-11 sm:min-h-9" aria-expanded={verBitacora} onClick={() => setVerBitacora((v) => !v)}>
              {verBitacora ? 'Ocultar' : `Ver ${datos.bitacora.length} ${datos.bitacora.length === 1 ? 'registro' : 'registros'}`}
            </Button>
          }
        >
          {verBitacora && (
            <ol>
              {datos.bitacora.map((b) => (
                <li key={b.id} className="flex flex-wrap gap-x-3 gap-y-0.5 border-b border-border px-4 py-2.5 text-sm last:border-b-0">
                  <span className="w-28 text-xs text-muted-foreground">{fechaHora(b.creado_en)}</span>
                  <Chip>{NOMBRE_ACCION[b.accion]}</Chip>
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">{lista.find((a) => a.id === b.actividad_id)?.titulo ?? 'Actividad borrada'}</span>
                    <span className="text-muted-foreground"> · {b.que_hizo}</span>
                    {b.pendiente && <span className="block text-xs text-muted-foreground">Pendiente: {b.pendiente}</span>}
                  </span>
                  <span className="text-xs text-muted-foreground">{b.autor_nombre}</span>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      )}
      {editando && (
        <ModalActividad
          inicial={editando}
          personas={personas}
          error={error}
          onCerrar={() => setEditando(null)}
          onGuardar={async (a) => (await ejecutar(() => guardarActividad(a))) && setEditando(null)}
        />
      )}
      {avance?.id && (
        <ModalAvance
          actividad={avance}
          error={error}
          onCerrar={() => setAvance(null)}
          onGuardar={async (e) => (await ejecutar(() => registrarAvance({ ...e, actividad_id: avance.id as string }))) && setAvance(null)}
        />
      )}
      {borrando?.id && (
        <ConfirmarBorrado
          objeto="la actividad"
          nombre={borrando.titulo}
          consecuencia="También se borra su bitácora de avances."
          onBorrar={() => borrarActividad(borrando.id as string)}
          onCerrar={() => setBorrando(null)}
          onBorrado={async () => {
            setBorrando(null);
            await recargar();
          }}
        />
      )}
    </div>
  );
}

function Pie({ guardando, onCerrar, onGuardar, error }: { guardando: boolean; onCerrar: () => void; onGuardar: () => void; error: string | null }) {
  return (
    <>
      <div className="mt-3">
        <AvisoError texto={error} />
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <Button type="button" variant="outline" className="min-h-11 sm:min-h-9" onClick={onCerrar} disabled={guardando}>
          Cancelar
        </Button>
        <Button type="button" className="min-h-11 sm:min-h-9" disabled={guardando} onClick={onGuardar}>
          {guardando ? 'Guardando…' : 'Guardar'}
        </Button>
      </div>
    </>
  );
}

function ModalActividad({
  inicial,
  personas,
  error,
  onCerrar,
  onGuardar,
}: {
  inicial: ActividadTv;
  personas: Opcion[];
  error: string | null;
  onCerrar: () => void;
  onGuardar: (a: ActividadTv) => Promise<unknown>;
}) {
  const [a, setA] = useState(inicial);
  const [guardando, setGuardando] = useState(false);
  const cambiar = (c: Partial<ActividadTv>) => setA((x) => ({ ...x, ...c }));
  return (
    <Modal abierto tamano="lg" onCerrar={onCerrar} titulo={a.id ? 'Editar actividad' : 'Nueva actividad'}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="actividad_titulo">Título</Label>
          <Input id="actividad_titulo" value={a.titulo} maxLength={120} onChange={(e) => cambiar({ titulo: e.target.value })} className="min-h-11" />
        </div>
        <CustomSelect
          id="actividad_persona"
          label="Responsable"
          value={a.persona_id ?? ''}
          onChange={(v) => cambiar({ persona_id: v || null })}
          options={[{ value: '', label: 'Sin responsable' }, ...personas.map((p) => ({ value: p.id, label: p.nombre }))]}
        />
        <CustomSelect
          id="actividad_estado"
          label="Estado"
          value={a.estado}
          onChange={(v) => cambiar({ estado: v as EstadoActividad })}
          options={ESTADOS_ACTIVIDAD.map((e) => ({
            value: e,
            label: NOMBRE_ESTADO[e],
          }))}
        />
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="actividad_paso">Siguiente paso (opcional)</Label>
          <Input
            id="actividad_paso"
            value={a.siguiente_paso ?? ''}
            maxLength={200}
            onChange={(e) => cambiar({ siguiente_paso: e.target.value })}
            className="min-h-11"
          />
        </div>
      </div>
      <Pie
        guardando={guardando}
        error={error}
        onCerrar={onCerrar}
        onGuardar={async () => {
          setGuardando(true);
          await onGuardar(a);
          setGuardando(false);
        }}
      />
    </Modal>
  );
}

function ModalAvance({
  actividad,
  error,
  onCerrar,
  onGuardar,
}: {
  actividad: ActividadTv;
  error: string | null;
  onCerrar: () => void;
  onGuardar: (e: { autor_nombre: string; accion: AccionBitacora; que_hizo: string; pendiente: string }) => Promise<unknown>;
}) {
  const [autor, setAutor] = useState(obtenerUsuarioActual()?.usuario.nombre_completo?.split(' ')[0] ?? '');
  const [accion, setAccion] = useState<AccionBitacora>('avance');
  const [queHizo, setQueHizo] = useState('');
  const [pendiente, setPendiente] = useState('');
  const [guardando, setGuardando] = useState(false);
  return (
    <Modal abierto tamano="lg" onCerrar={onCerrar} titulo="Registrar avance" descripcion={actividad.titulo}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="avance_autor">Quién registra</Label>
          <Input id="avance_autor" value={autor} maxLength={80} onChange={(e) => setAutor(e.target.value)} className="min-h-11" />
        </div>
        <CustomSelect
          id="avance_accion"
          label="Tipo"
          value={accion}
          onChange={(v) => setAccion(v as AccionBitacora)}
          options={ACCIONES_BITACORA.map((x) => ({
            value: x,
            label: NOMBRE_ACCION[x],
          }))}
        />
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="avance_que">Qué se hizo</Label>
          <Textarea id="avance_que" rows={3} maxLength={500} value={queHizo} onChange={(e) => setQueHizo(e.target.value)} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="avance_pendiente">Qué queda pendiente (opcional)</Label>
          <Textarea id="avance_pendiente" rows={2} maxLength={500} value={pendiente} onChange={(e) => setPendiente(e.target.value)} />
        </div>
      </div>
      <Pie
        guardando={guardando}
        error={error}
        onCerrar={onCerrar}
        onGuardar={async () => {
          setGuardando(true);
          await onGuardar({
            autor_nombre: autor,
            accion,
            que_hizo: queHizo,
            pendiente,
          });
          setGuardando(false);
        }}
      />
    </Modal>
  );
}
