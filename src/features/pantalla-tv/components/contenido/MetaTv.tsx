'use client';

// Meta del mes (simon_metas): título, avance, estado y si se ve en la TV.

import { useState } from 'react';
import { CalendarClock, Eye, EyeOff, History, Pencil, Plus, Target, Trash2 } from 'lucide-react';
import { Modal } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CustomSelect } from '@/components/ui/custom-select';
import { SelectorFecha } from '@/components/ui/selector-fecha';
import { hoyLima } from '@/lib/datos/actions';
import { AvisoError, BotonIcono, Chip, Esqueleto, EstadoVacio, FranjaEstado, Panel, fechaCorta } from '@/components/panel';
import { ConfirmarBorrado } from '@/components/panel/ConfirmarBorrado';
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
  return {
    id: null,
    anio,
    mes,
    titulo: '',
    porcentaje: 0,
    estado: 'iniciado',
    visible: true,
    fecha_limite: null,
    imagen_url: null,
  };
}

function diasRestantes(anio: number, mes: number): number {
  const hoy = hoyLima();
  const ultimo = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  const fin = `${anio}-${String(mes).padStart(2, '0')}-${String(ultimo).padStart(2, '0')}`;
  return Math.max(0, Math.round((Date.parse(fin) - Date.parse(hoy)) / 86_400_000));
}

export function MetaTv() {
  const { datos, error, setError, ocupado, ejecutar, recargar } = useLista(metas);
  const [editando, setEditandoBase] = useState<Meta | null>(null);
  const [borrando, setBorrando] = useState<Meta | null>(null);
  const setEditando = (m: Meta | null) => {
    setError(null);
    setEditandoBase(m);
  };
  const [anio, mes] = hoyLima().split('-').map(Number);
  const delMes = (datos ?? []).filter((m) => m.anio === anio && m.mes === mes);
  const anteriores = (datos ?? []).filter((m) => !(m.anio === anio && m.mes === mes));
  const dias = diasRestantes(anio, mes);

  return (
    <div className="space-y-4">
      <FranjaEstado
        titulo={
          <>
            <Target />
            <span>Resumen de metas</span>
          </>
        }
        datos={[
          {
            etiqueta: 'Metas del mes',
            valor: delMes.length,
            detalle: `${MESES[mes - 1]} ${anio}`,
            icono: <Target />,
          },
          {
            etiqueta: 'Visibles en la TV',
            valor: delMes.filter((m) => m.visible).length,
            detalle: 'Seleccionadas para mostrar',
            icono: <Eye />,
            tono: 'exito',
          },
          {
            etiqueta: 'Cierre del mes',
            valor: `${dias} días`,
            detalle: 'Para cumplir las metas',
            icono: <CalendarClock />,
            tono: dias <= 5 ? 'alerta' : 'neutro',
          },
        ]}
      />
      <Panel
        titulo={`Metas de ${MESES[mes - 1]} ${anio}`}
        icono={<Target />}
        descripcion="Crea, edita y elige qué metas muestra la TV."
        acciones={
          <Button type="button" className="min-h-11 sm:min-h-9" onClick={() => setEditando(nuevaMeta())}>
            <Plus className="size-4" /> Nueva meta
          </Button>
        }
      >
        {!editando && !borrando && <AvisoError texto={error} />}
        {!datos ? (
          !error && <Esqueleto filas={2} className="p-0" />
        ) : delMes.length === 0 ? (
          <EstadoVacio
            icono={<Target />}
            titulo="Este mes no tiene metas"
            descripcion="La TV muestra la meta y su avance en la vista Meta del mes."
            accion={
              <Button type="button" variant="outline" className="min-h-11 sm:min-h-9" onClick={() => setEditando(nuevaMeta())}>
                <Plus className="size-4" /> Crear la meta del mes
              </Button>
            }
          />
        ) : (
          <div className="space-y-3">
            {delMes.map((m) => (
              <TarjetaMeta
                key={m.id}
                meta={m}
                dias={dias}
                ocupado={ocupado}
                onVisible={() => void ejecutar(() => guardarMeta({ ...m, visible: !m.visible }))}
                onEditar={() => setEditando(m)}
                onBorrar={() => setBorrando(m)}
              />
            ))}
          </div>
        )}
      </Panel>
      {anteriores.length > 0 && (
        <Panel titulo="Metas de otros meses" icono={<History />} sinRelleno>
          <ul>
            {anteriores.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-2.5 text-sm last:border-b-0">
                <span className="w-28 text-xs text-muted-foreground">
                  {MESES[m.mes - 1]} {m.anio}
                </span>
                <span className="min-w-0 flex-1 truncate font-medium">{m.titulo}</span>
                <Chip>{NOMBRE_ESTADO[m.estado]}</Chip>
                <span className="w-12 text-right text-xs font-semibold tabular-nums">{m.porcentaje} %</span>
                <div className="flex gap-1.5">
                  <BotonIcono etiqueta="Editar meta" onClick={() => setEditando(m)}>
                    <Pencil />
                  </BotonIcono>
                  <BotonIcono etiqueta="Borrar meta" peligro onClick={() => setBorrando(m)}>
                    <Trash2 />
                  </BotonIcono>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {editando && (
        <ModalMeta
          inicial={editando}
          error={error}
          onCerrar={() => setEditando(null)}
          onGuardar={async (m) => (await ejecutar(() => guardarMeta(m))) && setEditando(null)}
        />
      )}
      {borrando?.id && (
        <ConfirmarBorrado
          objeto="la meta"
          nombre={borrando.titulo}
          consecuencia="Deja de salir en la TV."
          onBorrar={() => borrarMeta(borrando.id as string)}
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

function TarjetaMeta({
  meta: m,
  dias,
  ocupado,
  onVisible,
  onEditar,
  onBorrar,
}: {
  meta: Meta;
  dias: number;
  ocupado: boolean;
  onVisible: () => void;
  onEditar: () => void;
  onBorrar: () => void;
}) {
  const hitos = [25, 50, 75, 100];
  return (
    <article className="rounded-xl border border-border p-4">
      <div className="flex flex-wrap items-start gap-3">
        <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Target className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Chip tono={m.visible ? 'exito' : 'neutro'}>{m.visible ? 'En pantalla' : 'Oculta'}</Chip>
            <Chip
              tono={
                m.estado === 'finalizado'
                  ? 'exito'
                  : m.estado === 'en_progreso'
                    ? 'info'
                    : m.estado === 'cancelado'
                      ? 'peligro'
                      : m.estado === 'pausado'
                        ? 'alerta'
                        : 'neutro'
              }
            >
              {NOMBRE_ESTADO[m.estado]}
            </Chip>
            <span className="text-xs text-muted-foreground">{m.fecha_limite ? `Hasta ${fechaCorta(m.fecha_limite, true)}` : `${dias} días restantes`}</span>
          </div>
          <h3 className="mt-1 text-base leading-snug font-bold text-balance">{m.titulo}</h3>
        </div>
        <div className="flex gap-1.5">
          <BotonIcono etiqueta={m.visible ? 'Ocultar de la TV' : 'Mostrar en la TV'} disabled={ocupado} onClick={onVisible}>
            {m.visible ? <EyeOff /> : <Eye />}
          </BotonIcono>
          <BotonIcono etiqueta="Editar meta" onClick={onEditar}>
            <Pencil />
          </BotonIcono>
          <BotonIcono etiqueta="Borrar meta" peligro onClick={onBorrar}>
            <Trash2 />
          </BotonIcono>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {hitos.map((h) => (
          <Chip key={h} tono={m.porcentaje >= h ? 'exito' : 'neutro'} className={m.porcentaje >= h ? undefined : 'opacity-60'}>
            {h === 100 ? 'Meta' : `${h} %`}
          </Chip>
        ))}
        <span className="ml-auto text-sm font-bold text-primary tabular-nums">{m.porcentaje} %</span>
      </div>
      <div
        className="mt-2 h-2.5 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={m.porcentaje}
        aria-label={`Avance de ${m.titulo}`}
      >
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out motion-reduce:transition-none"
          style={{ width: `${m.porcentaje}%` }}
        />
      </div>
    </article>
  );
}

function ModalMeta({
  inicial,
  error,
  onCerrar,
  onGuardar,
}: {
  inicial: Meta;
  error: string | null;
  onCerrar: () => void;
  onGuardar: (m: Meta) => Promise<unknown>;
}) {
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
        <CustomSelect
          id="meta_mes"
          label="Mes"
          value={String(m.mes)}
          onChange={(v) => cambiar({ mes: Number(v) })}
          options={MESES.map((n, i) => ({ value: String(i + 1), label: n }))}
        />
        <CustomSelect
          id="meta_anio"
          label="Año"
          value={String(m.anio)}
          onChange={(v) => cambiar({ anio: Number(v) })}
          options={[anioActual - 1, anioActual, anioActual + 1].map((a) => ({
            value: String(a),
            label: String(a),
          }))}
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
        <CustomSelect
          id="meta_estado"
          label="Estado"
          value={m.estado}
          onChange={(v) => cambiar({ estado: v as Meta['estado'] })}
          options={ESTADOS_META.map((e) => ({
            value: e,
            label: NOMBRE_ESTADO[e],
          }))}
        />
        <SelectorFecha id="meta_limite" label="Fecha límite (opcional)" value={m.fecha_limite ?? ''} onChange={(v) => cambiar({ fecha_limite: v || null })} />
        <div className="space-y-1.5">
          <Label htmlFor="meta_imagen">Imagen (enlace https, opcional)</Label>
          <Input
            id="meta_imagen"
            value={m.imagen_url ?? ''}
            maxLength={500}
            placeholder="https://…"
            onChange={(e) => cambiar({ imagen_url: e.target.value })}
            className="min-h-11"
          />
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
