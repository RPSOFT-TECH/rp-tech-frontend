'use client';

// Secuencia de vistas de la TV (simon_pantalla_vistas): orden, segundos y
// cuáles rotan. Gerencia edita y guarda; coordinación la ve y puede saltar.

import { useState } from 'react';
import { ArrowDown, ArrowRight, ArrowUp, Clock, Eye, EyeOff, GripVertical, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { AvisoError, Panel } from '@/components/panel';
import { NOMBRE_VISTA, SEGUNDOS_MAX, SEGUNDOS_MIN, VISTAS, guardarVistas, type VistaPantalla, type VistaTv } from '@/lib/datos/simon';

const iguales = (a: VistaPantalla[], b: VistaPantalla[]) =>
  a.length === b.length && a.every((v, i) => v.vista === b[i].vista && v.segundos === b[i].segundos && v.activa === b[i].activa);

// Orden y tiempos iniciales, como "Restablecer" en SIMON: todas a 10 s y
// rotando servicios y puntualidad; anuncios, meta y actividades apagadas.
const APAGADAS_AL_INICIO: VistaTv[] = ['anuncios', 'meta', 'actividades'];
const SEGUNDOS_INICIO = 10;

const numeroInput =
  'rounded-lg border border-input bg-card text-center font-mono text-sm font-semibold text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-60';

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
  const [todas, setTodas] = useState(String(SEGUNDOS_INICIO));
  const [arrastrada, setArrastrada] = useState<number | null>(null);
  const [destino, setDestino] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const lista = borrador ?? vistas;
  const sucio = borrador !== null && !iguales(borrador, vistas);

  const cambiar = (nueva: VistaPantalla[]) => setBorrador(nueva);
  const llevar = (desde: number, hasta: number) => {
    if (desde === hasta || hasta < 0 || hasta >= lista.length) return;
    const copia = [...lista];
    const [movida] = copia.splice(desde, 1);
    copia.splice(hasta, 0, movida);
    cambiar(copia);
  };
  const editar = (i: number, c: Partial<VistaPantalla>) => cambiar(lista.map((v, k) => (k === i ? { ...v, ...c } : v)));
  const restablecer = () =>
    cambiar(
      VISTAS.map((vista, i) => ({
        ...(lista.find((v) => v.vista === vista) as VistaPantalla),
        orden: i + 1,
        segundos: SEGUNDOS_INICIO,
        activa: !APAGADAS_AL_INICIO.includes(vista),
      })),
    );
  const activas = lista.filter((v) => v.activa);
  const ciclo = activas.reduce((t, v) => t + (Number.isFinite(v.segundos) ? v.segundos : 0), 0);
  const soltar = () => {
    setArrastrada(null);
    setDestino(null);
  };

  return (
    <Panel
      titulo="Secuencia de vistas"
      icono={<SlidersHorizontal />}
      descripcion={
        esGerencia ? 'Arrastra o usa las flechas para ordenar; activa u oculta vistas de la rotación.' : 'Solo gerencia cambia el orden y los tiempos.'
      }
      acciones={
        esGerencia && (
          <button
            type="button"
            title="Restablecer el orden y los tiempos iniciales"
            onClick={restablecer}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-muted px-3 text-xs font-medium text-foreground transition-[transform,background-color] duration-150 hover:bg-accent active:scale-95 sm:min-h-8"
          >
            <RotateCcw className="size-3.5 text-primary" /> Restablecer
          </button>
        )
      }
      className="flex h-full flex-col"
      sinRelleno
    >
      <div className="flex-1 space-y-3.5 px-4 py-4 sm:px-5">
        {esGerencia && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/[0.04] px-4 py-3">
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                <Clock className="size-4" />
              </span>
              <div>
                <p className="text-sm leading-tight font-semibold text-foreground">Duración por vista</p>
                <p className="text-xs text-muted-foreground">
                  Ciclo total: <span className="font-mono text-foreground">{ciclo}s</span> ({(ciclo / 60).toFixed(1)} min · {activas.length} activas)
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                inputMode="numeric"
                aria-label="Duración por vista en segundos"
                min={SEGUNDOS_MIN}
                max={SEGUNDOS_MAX}
                value={todas}
                onChange={(e) => setTodas(e.target.value)}
                className={cn(numeroInput, 'h-11 w-20 sm:h-9')}
              />
              <span className="text-xs text-muted-foreground">seg</span>
              <button
                type="button"
                disabled={!todas}
                onClick={() => {
                  const segundos = Number.parseInt(todas, 10);
                  if (Number.isFinite(segundos)) cambiar(lista.map((v) => ({ ...v, segundos })));
                }}
                className="inline-flex h-11 items-center rounded-lg bg-foreground px-3.5 text-xs font-semibold text-background transition-[transform,opacity] duration-150 hover:opacity-85 active:scale-95 disabled:opacity-50 sm:h-9"
              >
                Aplicar
              </button>
            </div>
          </div>
        )}
        <ol className="space-y-2">
          {lista.map((v, i) => {
            const enTv = v.vista === actual && v.activa;
            const nombre = NOMBRE_VISTA[v.vista];
            return (
              <li
                key={v.vista}
                draggable={esGerencia}
                onDragStart={(e) => {
                  setArrastrada(i);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', v.vista);
                }}
                onDragOver={(e) => {
                  if (arrastrada === null) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (destino !== i) setDestino(i);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (arrastrada !== null) llevar(arrastrada, i);
                  soltar();
                }}
                onDragEnd={soltar}
                className={cn(
                  'flex items-center justify-between gap-2 rounded-lg border px-2 py-2 transition-colors duration-150 select-none sm:px-3',
                  esGerencia && 'cursor-grab active:cursor-grabbing',
                  arrastrada === i
                    ? 'border-dashed border-primary bg-primary/10 opacity-40'
                    : destino === i
                      ? 'border-primary bg-primary/10 ring-1 ring-primary'
                      : !v.activa
                        ? 'border-dashed border-border bg-muted/40 opacity-60'
                        : enTv
                          ? 'border-primary/40 bg-primary/5'
                          : 'border-border bg-card hover:border-foreground/20',
                )}
              >
                <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                  {esGerencia && (
                    <>
                      <GripVertical aria-hidden="true" className="hidden size-4 shrink-0 text-muted-foreground/70 sm:block" />
                      <div className="flex shrink-0 items-center">
                        {[
                          { paso: -1, Icono: ArrowUp, texto: 'Subir', fuera: i === 0 },
                          { paso: 1, Icono: ArrowDown, texto: 'Bajar', fuera: i === lista.length - 1 },
                        ].map(({ paso, Icono, texto, fuera }) => (
                          <button
                            key={texto}
                            type="button"
                            title={texto}
                            aria-label={`${texto} ${nombre}`}
                            disabled={fuera}
                            onClick={() => llevar(i, i + paso)}
                            className="grid size-9 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-20 sm:size-6"
                          >
                            <Icono className="size-3.5 sm:size-3" />
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                  <span className="w-6 shrink-0 text-center font-mono text-xs font-medium text-muted-foreground">#{i + 1}</span>
                  <span className="truncate text-sm font-medium text-foreground">{nombre}</span>
                  {enTv && <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary uppercase">En TV</span>}
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {esGerencia ? (
                    <label className="flex items-center gap-1 text-xs text-muted-foreground" title="Segundos de esta vista">
                      <input
                        type="number"
                        inputMode="numeric"
                        aria-label={`Segundos de ${nombre}`}
                        min={SEGUNDOS_MIN}
                        max={SEGUNDOS_MAX}
                        value={Number.isFinite(v.segundos) ? v.segundos : ''}
                        onChange={(e) => editar(i, { segundos: Number.parseInt(e.target.value, 10) })}
                        className={cn(numeroInput, 'h-10 w-14 text-xs sm:h-7')}
                      />
                      s
                    </label>
                  ) : (
                    <span className="font-mono text-xs text-muted-foreground">{v.segundos}s</span>
                  )}
                  <button
                    type="button"
                    aria-pressed={v.activa}
                    title={v.activa ? 'Ocultar de la rotación' : 'Activar en la rotación'}
                    aria-label={`${nombre}: ${v.activa ? 'activa, tocar para ocultar' : 'oculta, tocar para activar'}`}
                    disabled={!esGerencia}
                    onClick={() => editar(i, { activa: !v.activa })}
                    className={cn(
                      'inline-flex min-h-10 items-center gap-1 rounded-md border px-2.5 text-xs font-medium transition-colors duration-150 sm:min-h-7 disabled:cursor-default',
                      v.activa
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400'
                        : 'border-border bg-muted text-muted-foreground',
                    )}
                  >
                    {v.activa ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
                    <span className="hidden sm:inline">{v.activa ? 'Activa' : 'Oculta'}</span>
                  </button>
                  <button
                    type="button"
                    title="Mostrar esta vista ahora en la TV"
                    aria-label={`Mostrar ${nombre} ahora`}
                    disabled={ocupado || !v.activa || !v.guardada || sucio}
                    onClick={() => onIrA(v.vista)}
                    className="grid size-10 place-items-center rounded-md text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground disabled:opacity-30 sm:size-8"
                  >
                    <ArrowRight className="size-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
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
