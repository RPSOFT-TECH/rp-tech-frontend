'use client';

// Actividades internas (simon_actividades) y su bitácora de avances
// (simon_actividades_bitacora). La TV muestra el estado y el último avance.

import { useCallback, useEffect, useState } from 'react';
import { ClipboardPlus, Pencil, Plus, Trash2 } from 'lucide-react';
import { Modal } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { CustomSelect } from '@/components/ui/custom-select';
import { obtenerUsuarioActual } from '@/lib/datos/actions';
import { AvisoError, Etiqueta, Seccion, Vacio, fechaHora } from '@/components/panel';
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
const NUEVA: ActividadTv = { id: null, persona_id: null, titulo: '', estado: 'asignada', siguiente_paso: null };

export function ActividadesTv() {
  const leer = useCallback(() => actividades(), []);
  const { datos, error, setError, ocupado, ejecutar } = useLista(leer);
  const [personas, setPersonas] = useState<Opcion[]>([]);
  const [editando, setEditando] = useState<ActividadTv | null>(null);
  const [avance, setAvance] = useState<ActividadTv | null>(null);
  useEffect(() => {
    catalogosTv().then((r) => r.ok && setPersonas(r.datos.personas));
  }, []);
  const abrir = (fn: () => void) => {
    setError(null);
    fn();
  };
  const persona = (id: string | null) => personas.find((p) => p.id === id)?.nombre ?? null;

  return (
    <Seccion
      titulo="Actividades internas"
      extra={
        <Button type="button" size="sm" className="min-h-11 sm:min-h-7" onClick={() => abrir(() => setEditando(NUEVA))}>
          <Plus className="size-3.5" /> Nueva actividad
        </Button>
      }
    >
      {!editando && !avance && <AvisoError texto={error} />}
      {!datos ? (
        !error && <Vacio>Cargando…</Vacio>
      ) : datos.actividades.length === 0 ? (
        <Vacio>No hay actividades internas.</Vacio>
      ) : (
        <ul className="divide-y divide-border">
          {datos.actividades.map((a) => {
            const ultimo = datos.bitacora.find((b) => b.actividad_id === a.id);
            return (
              <li key={a.id} className="flex flex-wrap items-start gap-3 px-3 py-2 text-sm">
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold">{a.titulo}</span>
                    <Etiqueta>{NOMBRE_ESTADO[a.estado]}</Etiqueta>
                    {persona(a.persona_id) && <span className="text-xs text-muted-foreground">{persona(a.persona_id)}</span>}
                  </div>
                  {a.siguiente_paso && <p className="text-xs text-muted-foreground">Siguiente paso: {a.siguiente_paso}</p>}
                  {ultimo && (
                    <p className="text-[11px] text-muted-foreground">
                      Último: {NOMBRE_ACCION[ultimo.accion]} · {ultimo.que_hizo} · {ultimo.autor_nombre}, {fechaHora(ultimo.creado_en)}
                    </p>
                  )}
                </div>
                <div className="flex gap-1">
                  <Button type="button" size="icon" variant="ghost" className="size-11 sm:size-8" aria-label="Registrar avance" onClick={() => abrir(() => setAvance(a))}>
                    <ClipboardPlus className="size-4" />
                  </Button>
                  <Button type="button" size="icon" variant="ghost" className="size-11 sm:size-8" aria-label="Editar actividad" onClick={() => abrir(() => setEditando(a))}>
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="size-11 text-muted-foreground hover:text-destructive sm:size-8"
                    aria-label="Borrar actividad"
                    disabled={ocupado}
                    onClick={() => a.id && window.confirm(`¿Borrar la actividad "${a.titulo}"?`) && void ejecutar(() => borrarActividad(a.id as string))}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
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
    </Seccion>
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
        <CustomSelect id="actividad_estado" label="Estado" value={a.estado} onChange={(v) => cambiar({ estado: v as EstadoActividad })} options={ESTADOS_ACTIVIDAD.map((e) => ({ value: e, label: NOMBRE_ESTADO[e] }))} />
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="actividad_paso">Siguiente paso (opcional)</Label>
          <Input id="actividad_paso" value={a.siguiente_paso ?? ''} maxLength={200} onChange={(e) => cambiar({ siguiente_paso: e.target.value })} className="min-h-11" />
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
        <CustomSelect id="avance_accion" label="Tipo" value={accion} onChange={(v) => setAccion(v as AccionBitacora)} options={ACCIONES_BITACORA.map((x) => ({ value: x, label: NOMBRE_ACCION[x] }))} />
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
          await onGuardar({ autor_nombre: autor, accion, que_hizo: queHizo, pendiente });
          setGuardando(false);
        }}
      />
    </Modal>
  );
}
