'use client';

// Secuencia de vistas de la TV (simon_pantalla_vistas): orden, segundos y
// cuáles rotan. Gerencia edita y guarda; coordinación la ve y puede saltar.

import { useState } from 'react';
import { ArrowDown, ArrowRight, ArrowUp, Eye, EyeOff, ListOrdered, Timer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { AvisoError, BotonIcono, Chip, Panel } from '@/components/panel';
import { NOMBRE_VISTA, SEGUNDOS_MAX, SEGUNDOS_MIN, guardarVistas, type VistaPantalla, type VistaTv } from '@/lib/datos/simon';

const iguales = (a: VistaPantalla[], b: VistaPantalla[]) =>
  a.length === b.length && a.every((v, i) => v.vista === b[i].vista && v.segundos === b[i].segundos && v.activa === b[i].activa);

export function SecuenciaVistas({
  pantallaId,
  vistas,
  actual,
  esGerencia,
  ocupado,
  onIrA,
  onGuardado,
}: {
  pantallaId: string;
  vistas: VistaPantalla[];
  actual: VistaTv | null;
  esGerencia: boolean;
  ocupado: boolean;
  onIrA: (v: VistaTv) => void;
  onGuardado: () => void;
}) {
  // Borrador local: mientras hay cambios sin guardar, el refresco no lo pisa.
  const [borrador, setBorrador] = useState<VistaPantalla[] | null>(null);
  const [todas, setTodas] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const lista = borrador ?? vistas;
  const sucio = borrador !== null && !iguales(borrador, vistas);

  const cambiar = (nueva: VistaPantalla[]) => setBorrador(nueva);
  const mover = (i: number, paso: -1 | 1) => {
    const j = i + paso;
    if (j < 0 || j >= lista.length) return;
    const copia = [...lista];
    [copia[i], copia[j]] = [copia[j], copia[i]];
    cambiar(copia);
  };
  const editar = (i: number, c: Partial<VistaPantalla>) => cambiar(lista.map((v, k) => (k === i ? { ...v, ...c } : v)));
  const activas = lista.filter((v) => v.activa).length;

  return (
    <Panel
      titulo="Secuencia de vistas"
      icono={<ListOrdered />}
      descripcion={
        esGerencia ? 'Ordena con las flechas, activa u oculta vistas y ajusta los segundos de cada una.' : 'Solo gerencia cambia el orden y los tiempos.'
      }
      sinRelleno
    >
      {esGerencia && (
        <div className="flex flex-wrap items-center gap-3 border-b border-border bg-accent/40 px-4 py-3">
          <Timer aria-hidden="true" className="size-4 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Duración para todas</p>
            <p className="text-xs text-muted-foreground">
              {activas} activas · ciclo de {lista.filter((v) => v.activa).reduce((t, v) => t + (Number.isFinite(v.segundos) ? v.segundos : 0), 0)} s
            </p>
          </div>
          <Input
            aria-label="Segundos para todas las vistas"
            type="number"
            inputMode="numeric"
            min={SEGUNDOS_MIN}
            max={SEGUNDOS_MAX}
            value={todas}
            placeholder="10"
            onChange={(e) => setTodas(e.target.value)}
            className="min-h-11 w-20 sm:min-h-9"
          />
          <span className="text-xs text-muted-foreground">s</span>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 sm:min-h-9"
            disabled={!todas}
            onClick={() => {
              const s = Number.parseInt(todas, 10);
              if (Number.isFinite(s)) cambiar(lista.map((v) => ({ ...v, segundos: s })));
            }}
          >
            Aplicar
          </Button>
        </div>
      )}
      <ol className="space-y-1.5 p-3">
        {lista.map((v, i) => {
          const enTv = v.vista === actual && v.activa;
          return (
            <li
              key={v.vista}
              className={cn(
                'flex flex-wrap items-center gap-2 rounded-lg border px-2.5 py-2 transition-colors duration-150',
                enTv ? 'border-primary/40 bg-primary/5' : v.activa ? 'border-border bg-card' : 'border-dashed border-border bg-muted/30',
              )}
            >
              {esGerencia && (
                <div className="flex flex-col">
                  <button
                    type="button"
                    aria-label={`Subir ${NOMBRE_VISTA[v.vista]}`}
                    disabled={i === 0}
                    onClick={() => mover(i, -1)}
                    className="flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
                  >
                    <ArrowUp className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Bajar ${NOMBRE_VISTA[v.vista]}`}
                    disabled={i === lista.length - 1}
                    onClick={() => mover(i, 1)}
                    className="flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
                  >
                    <ArrowDown className="size-3.5" />
                  </button>
                </div>
              )}
              <span className="w-7 text-xs text-muted-foreground tabular-nums">#{i + 1}</span>
              <span className={cn('min-w-0 flex-1 text-sm', v.activa ? 'font-medium text-foreground' : 'text-muted-foreground')}>
                {NOMBRE_VISTA[v.vista]}
                {enTv && (
                  <Chip tono="primario" className="ml-2 align-middle">
                    EN TV
                  </Chip>
                )}
              </span>
              {esGerencia ? (
                <label className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Input
                    type="number"
                    inputMode="numeric"
                    aria-label={`Segundos de ${NOMBRE_VISTA[v.vista]}`}
                    min={SEGUNDOS_MIN}
                    max={SEGUNDOS_MAX}
                    value={Number.isFinite(v.segundos) ? v.segundos : ''}
                    onChange={(e) =>
                      editar(i, {
                        segundos: Number.parseInt(e.target.value, 10),
                      })
                    }
                    className="min-h-10 w-16 sm:min-h-8"
                  />
                  s
                </label>
              ) : (
                <span className="text-xs text-muted-foreground tabular-nums">{v.segundos} s</span>
              )}
              <button
                type="button"
                aria-pressed={v.activa}
                aria-label={`${NOMBRE_VISTA[v.vista]}: ${v.activa ? 'activa, tocar para ocultar' : 'oculta, tocar para activar'}`}
                disabled={!esGerencia}
                onClick={() => editar(i, { activa: !v.activa })}
                className={cn(
                  'inline-flex min-h-10 items-center gap-1 rounded-md border px-2 text-xs font-semibold transition-colors duration-150 sm:min-h-8 disabled:cursor-default',
                  v.activa ? 'border-emerald-600/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'border-border text-muted-foreground',
                )}
              >
                {v.activa ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
                {v.activa ? 'Activa' : 'Oculta'}
              </button>
              <BotonIcono
                etiqueta={`Mostrar ${NOMBRE_VISTA[v.vista]} ahora`}
                disabled={ocupado || !v.activa || !v.guardada || sucio}
                onClick={() => onIrA(v.vista)}
              >
                <ArrowRight />
              </BotonIcono>
            </li>
          );
        })}
      </ol>
      {esGerencia && (sucio || error) && (
        <div className="sticky bottom-0 flex flex-wrap items-center gap-2 border-t border-border bg-card/95 px-4 py-3 backdrop-blur-sm">
          <div className="min-w-0 flex-1">{error ? <AvisoError texto={error} /> : <p className="text-sm font-medium">Tienes cambios sin guardar.</p>}</div>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 sm:min-h-9"
            disabled={guardando}
            onClick={() => {
              setBorrador(null);
              setError(null);
            }}
          >
            Descartar
          </Button>
          <Button
            type="button"
            className="min-h-11 sm:min-h-9"
            disabled={guardando || !sucio}
            onClick={async () => {
              setGuardando(true);
              const r = await guardarVistas(pantallaId, lista);
              setGuardando(false);
              if (r.ok) {
                setBorrador(null);
                setError(null);
                onGuardado();
              } else {
                setError(r.error);
              }
            }}
          >
            {guardando ? 'Guardando…' : 'Guardar secuencia'}
          </Button>
        </div>
      )}
    </Panel>
  );
}
