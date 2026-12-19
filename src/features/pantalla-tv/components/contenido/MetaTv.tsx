'use client';

// Meta del mes (simon_metas): título, avance, estado y si se ve en la TV.

import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Modal } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CustomSelect } from '@/components/ui/custom-select';
import { SelectorFecha } from '@/components/ui/selector-fecha';
import { hoyLima } from '@/lib/datos/actions';
import { AvisoError, Etiqueta, Seccion, Vacio, fechaCorta } from '@/components/panel';
import { ESTADOS_META, borrarMeta, guardarMeta, metas, type MetaTv as Meta } from '@/lib/datos/simon';
import { useLista } from './useLista';

const NOMBRE_ESTADO: Record<Meta['estado'], string> = {
  iniciado: 'Iniciada',
  en_progreso: 'En progreso',
  finalizado: 'Finalizada',
  pausado: 'Pausada',
  cancelado: 'Cancelada',
};
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Setiembre', 'Octubre', 'Noviembre', 'Diciembre'];

function nuevaMeta(): Meta {
  const [anio, mes] = hoyLima().split('-').map(Number);
  return { id: null, anio, mes, titulo: '', porcentaje: 0, estado: 'iniciado', visible: true, fecha_limite: null, imagen_url: null };
}

export function MetaTv() {
  const { datos, error, setError, ocupado, ejecutar } = useLista(metas);
  const [editando, setEditandoBase] = useState<Meta | null>(null);
  const setEditando = (m: Meta | null) => {
    setError(null);
    setEditandoBase(m);
  };

  return (
    <Seccion
      titulo="Metas"
      extra={
        <Button type="button" size="sm" className="min-h-11 sm:min-h-7" onClick={() => setEditando(nuevaMeta())}>
          <Plus className="size-3.5" /> Nueva meta
        </Button>
      }
    >
      <AvisoError texto={error} />
      {!datos ? (
        !error && <Vacio>Cargando…</Vacio>
      ) : datos.length === 0 ? (
        <Vacio>No hay metas registradas.</Vacio>
      ) : (
        <ul className="divide-y divide-border">
          {datos.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm">
              <span className="w-28 text-xs text-muted-foreground">
                {MESES[m.mes - 1]} {m.anio}
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold">{m.titulo}</span>
                  <Etiqueta>{NOMBRE_ESTADO[m.estado]}</Etiqueta>
                  {!m.visible && <Etiqueta className="bg-muted text-muted-foreground">Oculta en la TV</Etiqueta>}
                  {m.fecha_limite && <span className="text-xs text-muted-foreground">Hasta {fechaCorta(m.fecha_limite, true)}</span>}
                </div>
                <div className="flex items-center gap-2" aria-label={`Avance ${m.porcentaje} %`}>
                  <div className="h-2 w-40 overflow-hidden rounded-full bg-muted">
                    <div className="h-full bg-primary" style={{ width: `${m.porcentaje}%` }} />
                  </div>
                  <span className="text-xs font-semibold">{m.porcentaje} %</span>
                </div>
              </div>
              <div className="flex gap-1">
                <Button type="button" size="icon" variant="ghost" className="size-11 sm:size-8" aria-label="Editar meta" onClick={() => setEditando(m)}>
                  <Pencil className="size-4" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="size-11 text-muted-foreground hover:text-destructive sm:size-8"
                  aria-label="Borrar meta"
                  disabled={ocupado}
                  onClick={() => m.id && window.confirm(`¿Borrar la meta "${m.titulo}"?`) && void ejecutar(() => borrarMeta(m.id as string))}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editando && <ModalMeta inicial={editando} error={error} onCerrar={() => setEditando(null)} onGuardar={async (m) => (await ejecutar(() => guardarMeta(m))) && setEditando(null)} />}
    </Seccion>
  );
}

function ModalMeta({ inicial, error, onCerrar, onGuardar }: { inicial: Meta; error: string | null; onCerrar: () => void; onGuardar: (m: Meta) => Promise<unknown> }) {
  const [m, setM] = useState(inicial);
  const [guardando, setGuardando] = useState(false);
  const cambiar = (c: Partial<Meta>) => setM((x) => ({ ...x, ...c }));
  const anioActual = Number(hoyLima().slice(0, 4));
  return (
    <Modal abierto tamano="lg" onCerrar={onCerrar} titulo={m.id ? 'Editar meta' : 'Nueva meta'}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="meta_titulo">Título</Label>
          <Input id="meta_titulo" value={m.titulo} maxLength={120} onChange={(e) => cambiar({ titulo: e.target.value })} className="min-h-11" />
        </div>
        <CustomSelect id="meta_mes" label="Mes" value={String(m.mes)} onChange={(v) => cambiar({ mes: Number(v) })} options={MESES.map((n, i) => ({ value: String(i + 1), label: n }))} />
        <CustomSelect
          id="meta_anio"
          label="Año"
          value={String(m.anio)}
          onChange={(v) => cambiar({ anio: Number(v) })}
          options={[anioActual - 1, anioActual, anioActual + 1].map((a) => ({ value: String(a), label: String(a) }))}
        />
        <div className="space-y-1.5">
          <Label htmlFor="meta_porcentaje">Avance (%)</Label>
          <Input
            id="meta_porcentaje"
            type="number"
            inputMode="numeric"
            min={0}
            max={100}
            value={Number.isFinite(m.porcentaje) ? m.porcentaje : ''}
            onChange={(e) => cambiar({ porcentaje: Number(e.target.value) })}
            className="min-h-11 w-28"
          />
        </div>
        <CustomSelect id="meta_estado" label="Estado" value={m.estado} onChange={(v) => cambiar({ estado: v as Meta['estado'] })} options={ESTADOS_META.map((e) => ({ value: e, label: NOMBRE_ESTADO[e] }))} />
        <SelectorFecha id="meta_limite" label="Fecha límite (opcional)" value={m.fecha_limite ?? ''} onChange={(v) => cambiar({ fecha_limite: v || null })} />
        <div className="space-y-1.5">
          <Label htmlFor="meta_imagen">Imagen (enlace https, opcional)</Label>
          <Input id="meta_imagen" value={m.imagen_url ?? ''} maxLength={500} placeholder="https://…" onChange={(e) => cambiar({ imagen_url: e.target.value })} className="min-h-11" />
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" className="size-4" checked={m.visible} onChange={(e) => cambiar({ visible: e.target.checked })} />
          Mostrar en la TV
        </label>
      </div>
      <div className="mt-3">
        <AvisoError texto={error} />
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <Button type="button" variant="outline" className="min-h-11 sm:min-h-9" onClick={onCerrar} disabled={guardando}>
          Cancelar
        </Button>
        <Button
          type="button"
          className="min-h-11 sm:min-h-9"
          disabled={guardando}
          onClick={async () => {
            setGuardando(true);
            await onGuardar(m);
            setGuardando(false);
          }}
        >
          {guardando ? 'Guardando…' : 'Guardar'}
        </Button>
      </div>
    </Modal>
  );
}
