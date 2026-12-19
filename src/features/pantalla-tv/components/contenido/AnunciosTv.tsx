'use client';

// Anuncios de la TV (simon_anuncios): título, etiqueta, descripción,
// responsables y vigencia. Inactivos o vencidos no salen en la TV.

import { useState } from 'react';
import { Archive, CalendarClock, Eye, EyeOff, Megaphone, Pencil, Plus, Trash2 } from 'lucide-react';
import { Modal } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { AvisoError, BotonIcono, Chip, Esqueleto, EstadoVacio, FranjaEstado, Panel, fechaHora } from '@/components/panel';
import { ConfirmarBorrado } from '@/components/panel/ConfirmarBorrado';
import { CintaTv } from './CintaTv';
import { anuncios, borrarAnuncio, guardarAnuncio, type AnuncioTv } from '@/lib/datos/simon';
import { useLista } from './useLista';

const NUEVO: AnuncioTv = {
  id: null,
  etiqueta: null,
  titulo: '',
  descripcion: null,
  responsables: [],
  desde: null,
  hasta: null,
  activo: true,
};

/** datetime-local ↔ ISO: el campo trabaja en la hora del navegador (Lima). */
const aCampo = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');
const deCampo = (valor: string) => (valor ? new Date(valor).toISOString() : null);

function vigencia(a: AnuncioTv): string | null {
  if (!a.activo) return 'Inactivo';
  const ahora = new Date();
  if (a.hasta && new Date(a.hasta) <= ahora) return 'Vencido';
  if (a.desde && new Date(a.desde) > ahora) return 'Programado';
  return null;
}

export function AnunciosTv() {
  const { datos, error, setError, ocupado, ejecutar, recargar } = useLista(anuncios);
  const [editando, setEditandoBase] = useState<AnuncioTv | null>(null);
  const [borrando, setBorrando] = useState<AnuncioTv | null>(null);
  const setEditando = (a: AnuncioTv | null) => {
    setError(null);
    setEditandoBase(a);
  };
  const enTv = (datos ?? []).filter((a) => !vigencia(a)).length;
  const programados = (datos ?? []).filter((a) => vigencia(a) === 'Programado').length;

  return (
    <div className="space-y-4">
      <FranjaEstado
        titulo={
          <>
            <Megaphone />
            <span>Resumen de anuncios</span>
          </>
        }
        datos={[
          {
            etiqueta: 'En la TV ahora',
            valor: enTv,
            detalle: 'Activos y vigentes',
            icono: <Megaphone />,
            tono: enTv > 0 ? 'exito' : 'neutro',
          },
          {
            etiqueta: 'Programados',
            valor: programados,
            detalle: 'Empiezan más adelante',
            icono: <CalendarClock />,
          },
          {
            etiqueta: 'Registrados',
            valor: datos?.length ?? 0,
            detalle: 'Incluye vencidos e inactivos',
            icono: <Archive />,
          },
        ]}
      />
      <Panel
        titulo="Anuncios"
        icono={<Megaphone />}
        descripcion="Salen en la vista Anuncios mientras estén activos y dentro de su vigencia."
        sinRelleno
        acciones={
          <Button type="button" className="min-h-11 sm:min-h-9" onClick={() => setEditando(NUEVO)}>
            <Plus className="size-4" /> Nuevo anuncio
          </Button>
        }
      >
        {!editando && !borrando && <AvisoError texto={error} />}
        {!datos ? (
          !error && <Esqueleto filas={3} />
        ) : datos.length === 0 ? (
          <EstadoVacio
            icono={<Megaphone />}
            titulo="Sin anuncios"
            descripcion="Avisos para el equipo: capacitaciones, cambios de horario, logros."
            accion={
              <Button type="button" variant="outline" className="min-h-11 sm:min-h-9" onClick={() => setEditando(NUEVO)}>
                <Plus className="size-4" /> Crear el primero
              </Button>
            }
          />
        ) : (
          <ul>
            {datos.map((a) => {
              const estado = vigencia(a);
              return (
                <li key={a.id} className="flex flex-wrap items-start gap-3 border-b border-border px-4 py-3 last:border-b-0 hover:bg-muted/30">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Chip tono={estado ? (estado === 'Programado' ? 'info' : 'neutro') : 'exito'}>{estado ?? 'En la TV'}</Chip>
                      {a.etiqueta && <Chip tono="primario">{a.etiqueta}</Chip>}
                    </div>
                    <p className="mt-1 font-semibold text-pretty">{a.titulo}</p>
                    {a.descripcion && <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{a.descripcion}</p>}
                    <p className="mt-1 text-xs text-muted-foreground">
                      {a.responsables.length > 0 && <>Responsables: {a.responsables.join(', ')} · </>}
                      {a.desde ? `Desde ${fechaHora(a.desde)}` : 'Desde ya'}
                      {a.hasta ? ` · hasta ${fechaHora(a.hasta)}` : ' · sin fecha de fin'}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <BotonIcono
                      etiqueta={a.activo ? 'Desactivar anuncio' : 'Activar anuncio'}
                      disabled={ocupado}
                      onClick={() => void ejecutar(() => guardarAnuncio({ ...a, activo: !a.activo }))}
                    >
                      {a.activo ? <EyeOff /> : <Eye />}
                    </BotonIcono>
                    <BotonIcono etiqueta="Editar anuncio" onClick={() => setEditando(a)}>
                      <Pencil />
                    </BotonIcono>
                    <BotonIcono etiqueta="Borrar anuncio" peligro onClick={() => setBorrando(a)}>
                      <Trash2 />
                    </BotonIcono>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
      <CintaTv />
      {editando && (
        <ModalAnuncio
          inicial={editando}
          error={error}
          onCerrar={() => setEditando(null)}
          onGuardar={async (a) => (await ejecutar(() => guardarAnuncio(a))) && setEditando(null)}
        />
      )}
      {borrando?.id && (
        <ConfirmarBorrado
          objeto="el anuncio"
          nombre={borrando.titulo}
          consecuencia="Deja de salir en la TV."
          onBorrar={() => borrarAnuncio(borrando.id as string)}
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

function ModalAnuncio({
  inicial,
  error,
  onCerrar,
  onGuardar,
}: {
  inicial: AnuncioTv;
  error: string | null;
  onCerrar: () => void;
  onGuardar: (a: AnuncioTv) => Promise<unknown>;
}) {
  const [a, setA] = useState(inicial);
  const [responsables, setResponsables] = useState(inicial.responsables.join(', '));
  const [guardando, setGuardando] = useState(false);
  const cambiar = (c: Partial<AnuncioTv>) => setA((x) => ({ ...x, ...c }));
  return (
    <Modal abierto tamano="lg" onCerrar={onCerrar} titulo={a.id ? 'Editar anuncio' : 'Nuevo anuncio'}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="anuncio_titulo">Título</Label>
          <Input id="anuncio_titulo" value={a.titulo} maxLength={120} onChange={(e) => cambiar({ titulo: e.target.value })} className="min-h-11" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="anuncio_etiqueta">Etiqueta (opcional)</Label>
          <Input
            id="anuncio_etiqueta"
            value={a.etiqueta ?? ''}
            maxLength={40}
            placeholder="Capacitación, Aviso…"
            onChange={(e) => cambiar({ etiqueta: e.target.value })}
            className="min-h-11"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="anuncio_responsables">Responsables (separados por coma)</Label>
          <Input id="anuncio_responsables" value={responsables} onChange={(e) => setResponsables(e.target.value)} className="min-h-11" />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="anuncio_descripcion">Descripción (opcional)</Label>
          <Textarea id="anuncio_descripcion" rows={3} maxLength={500} value={a.descripcion ?? ''} onChange={(e) => cambiar({ descripcion: e.target.value })} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="anuncio_desde">Desde (opcional)</Label>
          <Input
            id="anuncio_desde"
            type="datetime-local"
            value={aCampo(a.desde)}
            onChange={(e) => cambiar({ desde: deCampo(e.target.value) })}
            className="min-h-11"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="anuncio_hasta">Hasta (opcional)</Label>
          <Input
            id="anuncio_hasta"
            type="datetime-local"
            value={aCampo(a.hasta)}
            onChange={(e) => cambiar({ hasta: deCampo(e.target.value) })}
            className="min-h-11"
          />
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" className="size-4" checked={a.activo} onChange={(e) => cambiar({ activo: e.target.checked })} />
          Activo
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
            await onGuardar({
              ...a,
              responsables: responsables
                .split(',')
                .map((r) => r.trim())
                .filter(Boolean),
            });
            setGuardando(false);
          }}
        >
          {guardando ? 'Guardando…' : 'Guardar'}
        </Button>
      </div>
    </Modal>
  );
}
