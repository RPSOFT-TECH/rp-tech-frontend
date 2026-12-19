'use client';

// Anuncios de la TV (simon_anuncios): título, etiqueta, descripción,
// responsables y vigencia. Inactivos o vencidos no salen en la TV.

import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Modal } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { AvisoError, Etiqueta, Seccion, Vacio, fechaHora } from '@/components/panel';
import { anuncios, borrarAnuncio, guardarAnuncio, type AnuncioTv } from '@/lib/datos/simon';
import { useLista } from './useLista';

const NUEVO: AnuncioTv = { id: null, etiqueta: null, titulo: '', descripcion: null, responsables: [], desde: null, hasta: null, activo: true };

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
  const { datos, error, setError, ocupado, ejecutar } = useLista(anuncios);
  const [editando, setEditandoBase] = useState<AnuncioTv | null>(null);
  const setEditando = (a: AnuncioTv | null) => {
    setError(null);
    setEditandoBase(a);
  };

  return (
    <Seccion
      titulo="Anuncios"
      extra={
        <Button type="button" size="sm" className="min-h-11 sm:min-h-7" onClick={() => setEditando(NUEVO)}>
          <Plus className="size-3.5" /> Nuevo anuncio
        </Button>
      }
    >
      {!editando && <AvisoError texto={error} />}
      {!datos ? (
        !error && <Vacio>Cargando…</Vacio>
      ) : datos.length === 0 ? (
        <Vacio>No hay anuncios.</Vacio>
      ) : (
        <ul className="divide-y divide-border">
          {datos.map((a) => {
            const estado = vigencia(a);
            return (
              <li key={a.id} className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm">
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {a.etiqueta && <Etiqueta className="bg-primary/10 text-primary">{a.etiqueta}</Etiqueta>}
                    <span className="font-semibold">{a.titulo}</span>
                    {estado ? <Etiqueta className="bg-muted text-muted-foreground">{estado}</Etiqueta> : <Etiqueta className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">En la TV</Etiqueta>}
                  </div>
                  {a.descripcion && <p className="line-clamp-2 text-xs text-muted-foreground">{a.descripcion}</p>}
                  <p className="text-[11px] text-muted-foreground">
                    {a.responsables.length > 0 && `Responsables: ${a.responsables.join(', ')} · `}
                    {a.desde ? `Desde ${fechaHora(a.desde)}` : 'Desde ya'}
                    {a.hasta && ` · hasta ${fechaHora(a.hasta)}`}
                  </p>
                </div>
                <div className="flex gap-1">
                  <Button type="button" size="icon" variant="ghost" className="size-11 sm:size-8" aria-label="Editar anuncio" onClick={() => setEditando(a)}>
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="size-11 text-muted-foreground hover:text-destructive sm:size-8"
                    aria-label="Borrar anuncio"
                    disabled={ocupado}
                    onClick={() => a.id && window.confirm(`¿Borrar el anuncio "${a.titulo}"?`) && void ejecutar(() => borrarAnuncio(a.id as string))}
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
        <ModalAnuncio inicial={editando} error={error} onCerrar={() => setEditando(null)} onGuardar={async (a) => (await ejecutar(() => guardarAnuncio(a))) && setEditando(null)} />
      )}
    </Seccion>
  );
}

function ModalAnuncio({ inicial, error, onCerrar, onGuardar }: { inicial: AnuncioTv; error: string | null; onCerrar: () => void; onGuardar: (a: AnuncioTv) => Promise<unknown> }) {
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
          <Input id="anuncio_etiqueta" value={a.etiqueta ?? ''} maxLength={40} placeholder="Capacitación, Aviso…" onChange={(e) => cambiar({ etiqueta: e.target.value })} className="min-h-11" />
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
          <Input id="anuncio_desde" type="datetime-local" value={aCampo(a.desde)} onChange={(e) => cambiar({ desde: deCampo(e.target.value) })} className="min-h-11" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="anuncio_hasta">Hasta (opcional)</Label>
          <Input id="anuncio_hasta" type="datetime-local" value={aCampo(a.hasta)} onChange={(e) => cambiar({ hasta: deCampo(e.target.value) })} className="min-h-11" />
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
            await onGuardar({ ...a, responsables: responsables.split(',').map((r) => r.trim()).filter(Boolean) });
            setGuardando(false);
          }}
        >
          {guardando ? 'Guardando…' : 'Guardar'}
        </Button>
      </div>
    </Modal>
  );
}
