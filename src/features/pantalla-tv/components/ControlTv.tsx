'use client';

// Control en vivo de la TV, con la estructura del admin de SIMON: franja de
// estado arriba, control remoto y saltos a la izquierda, secuencia de vistas
// a la derecha. Cada botón es una orden (simon_orden) o un ajuste
// (simon_ajustar_pantalla); la TV la toma en su siguiente lectura.

import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, Moon, Music, Pause, Play, RotateCcw, SkipForward, Sun, Tv } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { AvisoError, Chip, Esqueleto, FranjaEstado, Panel } from '@/components/panel';
import {
  NOMBRE_VISTA,
  ajustarTv,
  configuracionTv,
  estadoTv,
  ordenTv,
  pausaVigente,
  vistasPantalla,
  type AccionTv,
  type AjustesTv,
  type EstadoTv,
  type PantallaTv,
  type VistaPantalla,
  type VistaTv,
} from '@/lib/datos/simon';
import { SecuenciaVistas } from './SecuenciaVistas';

const REFRESCO_MS = 5000;

const horaLima = (iso: string | null) =>
  iso
    ? new Intl.DateTimeFormat('es-PE', {
        timeZone: 'America/Lima',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(iso))
    : '';

export function ControlTv({ pantalla, esGerencia }: { pantalla: PantallaTv; esGerencia: boolean }) {
  const [estado, setEstado] = useState<EstadoTv | null | undefined>(undefined);
  const [vistas, setVistas] = useState<VistaPantalla[]>([]);
  const [minutosPausa, setMinutosPausa] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    const [e, v] = await Promise.all([estadoTv(pantalla.id), vistasPantalla(pantalla.id)]);
    if (e.ok) setEstado(e.datos);
    else setError(e.error);
    if (v.ok) setVistas(v.datos);
  }, [pantalla.id]);

  useEffect(() => {
    let vigente = true;
    configuracionTv().then((r) => vigente && r.ok && setMinutosPausa(r.datos?.minutos_pausa ?? null));
    const leer = () => {
      if (vigente && document.visibilityState === 'visible') void cargar();
    };
    leer();
    const temporizador = window.setInterval(leer, REFRESCO_MS);
    return () => {
      vigente = false;
      window.clearInterval(temporizador);
    };
  }, [cargar]);

  const ejecutar = async (accion: () => Promise<{ ok: boolean; error?: string }>) => {
    setOcupado(true);
    const r = await accion();
    setOcupado(false);
    setError(r.ok ? null : (r.error ?? 'No se pudo completar la acción.'));
    await cargar();
  };
  const orden = (accion: AccionTv, vista: VistaTv | null = null) => void ejecutar(() => ordenTv(pantalla.codigo, accion, vista));
  const ajuste = (a: AjustesTv) => void ejecutar(() => ajustarTv(pantalla.codigo, a));

  if (estado === undefined) return error ? <AvisoError texto={error} /> : <Esqueleto filas={5} />;

  const activas = vistas.filter((v) => v.activa && v.guardada);
  const actual = activas.find((v) => v.vista === estado?.vista_actual) ?? null;
  const posicion = actual ? activas.indexOf(actual) + 1 : null;
  const ciclo = activas.reduce((total, v) => total + v.segundos, 0);
  const enPausa = pausaVigente(estado);

  return (
    <div className="space-y-4">
      <AvisoError texto={error} />
      <FranjaEstado
        datos={[
          {
            etiqueta: 'Vista actual',
            valor: estado?.vista_actual ? NOMBRE_VISTA[estado.vista_actual] : 'Sin datos',
            detalle: posicion ? `Diapositiva ${posicion} de ${activas.length}` : 'La TV aún no reporta',
            icono: <Tv />,
          },
          {
            etiqueta: 'Modo',
            valor: enPausa ? 'En pausa' : 'Reproduciendo',
            detalle: enPausa ? `Sigue sola a las ${horaLima(estado?.pausa_hasta ?? null)}` : `${activas.length} vistas activas`,
            icono: enPausa ? <Pause /> : <Play />,
            tono: enPausa ? 'alerta' : 'exito',
          },
          {
            etiqueta: 'Tiempo por vista',
            valor: actual ? `${actual.segundos} s` : '—',
            detalle: `Ciclo total ${ciclo} s`,
            icono: <Clock />,
          },
          {
            etiqueta: 'Auto-reanudación',
            valor: minutosPausa ? `${minutosPausa} min` : '—',
            detalle: 'Tras una pausa manual',
            icono: <RotateCcw />,
          },
        ]}
      />
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="space-y-4">
          <ControlRemoto enPausa={enPausa} ocupado={ocupado} activas={activas} actual={estado?.vista_actual ?? null} onOrden={orden} />
          <Musica estado={estado} ocupado={ocupado} onAjuste={ajuste} />
        </div>
        <SecuenciaVistas
          pantallaId={pantalla.id}
          vistas={vistas}
          actual={estado?.vista_actual ?? null}
          esGerencia={esGerencia}
          ocupado={ocupado}
          onIrA={(v) => orden('ir_a', v)}
          onGuardado={() => void cargar()}
        />
      </div>
    </div>
  );
}

function ControlRemoto({
  enPausa,
  ocupado,
  activas,
  actual,
  onOrden,
}: {
  enPausa: boolean;
  ocupado: boolean;
  activas: VistaPantalla[];
  actual: VistaTv | null;
  onOrden: (accion: AccionTv, vista?: VistaTv | null) => void;
}) {
  const redondo =
    'inline-flex items-center justify-center rounded-full transition-[transform,background-color] duration-150 ease-out active:scale-95 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50 motion-reduce:transition-none';
  return (
    <Panel titulo="Control remoto" icono={<Tv />}>
      <div className="flex items-center justify-center gap-5 py-2">
        <button
          type="button"
          aria-label="Vista anterior"
          title="Vista anterior"
          disabled={ocupado}
          onClick={() => onOrden('anterior')}
          className={cn(redondo, 'size-14 border border-border bg-muted text-foreground hover:bg-accent hover:text-accent-foreground')}
        >
          <ChevronLeft className="size-6" />
        </button>
        <button
          type="button"
          aria-label={enPausa ? 'Reanudar la rotación' : 'Pausar la rotación'}
          title={enPausa ? 'Reanudar' : 'Pausar'}
          disabled={ocupado}
          onClick={() => onOrden(enPausa ? 'play' : 'pausa')}
          className={cn(redondo, 'size-20 bg-primary text-primary-foreground shadow-lg shadow-primary/25 hover:bg-primary/90')}
        >
          {enPausa ? <Play className="size-8 translate-x-0.5" /> : <Pause className="size-8" />}
        </button>
        <button
          type="button"
          aria-label="Vista siguiente"
          title="Vista siguiente"
          disabled={ocupado}
          onClick={() => onOrden('siguiente')}
          className={cn(redondo, 'size-14 border border-border bg-muted text-foreground hover:bg-accent hover:text-accent-foreground')}
        >
          <ChevronRight className="size-6" />
        </button>
      </div>
      <p className="mt-3 mb-2 text-xs font-medium text-muted-foreground">Saltar directo a una vista activa</p>
      {activas.length === 0 ? (
        <p className="text-xs text-muted-foreground">No hay vistas activas. Actívalas en la secuencia.</p>
      ) : (
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {activas.map((v, i) => {
            const enTv = v.vista === actual;
            return (
              <button
                key={v.vista}
                type="button"
                aria-pressed={enTv}
                disabled={ocupado}
                onClick={() => onOrden('ir_a', v.vista)}
                className={cn(
                  'flex min-h-11 items-center justify-between gap-2 rounded-lg px-3 text-left text-sm transition-colors duration-150 sm:min-h-9 disabled:opacity-50',
                  enTv
                    ? 'bg-primary font-semibold text-primary-foreground'
                    : 'border border-border bg-muted text-foreground hover:bg-accent hover:text-accent-foreground',
                )}
              >
                <span className="min-w-0 truncate">
                  {i + 1}. {NOMBRE_VISTA[v.vista]}
                </span>
                {enTv && <span className="shrink-0 rounded bg-primary-foreground/20 px-1 text-[10px] font-bold whitespace-nowrap">EN TV</span>}
              </button>
            );
          })}
        </div>
      )}
    </Panel>
  );
}

function Musica({ estado, ocupado, onAjuste }: { estado: EstadoTv | null; ocupado: boolean; onAjuste: (a: AjustesTv) => void }) {
  const [lista, setLista] = useState(estado?.musica_lista ?? '');
  const sonando = !!estado?.musica_sonando;
  const oscuro = estado?.tema === 'oscuro';
  const sinEstado = !estado;
  return (
    <Panel
      titulo="Música y tema"
      icono={<Music />}
      acciones={<Chip tono={sonando ? 'exito' : 'neutro'}>{sonando ? 'Sonando' : 'Detenida'}</Chip>}
      descripcion={sinEstado ? 'Se activan después de la primera orden a la TV (por ejemplo, Pausar).' : undefined}
    >
      <div className="space-y-3">
        <div className="flex gap-2">
          <Input
            aria-label="Enlace o ID de la lista de YouTube"
            value={lista}
            maxLength={200}
            placeholder="Enlace o ID de la lista de YouTube"
            onChange={(e) => setLista(e.target.value)}
            className="min-h-11 min-w-0 flex-1 sm:min-h-9"
            disabled={sinEstado}
          />
          <Button
            type="button"
            variant="outline"
            className="min-h-11 sm:min-h-9"
            disabled={ocupado || sinEstado}
            onClick={() => onAjuste({ musica_lista: lista.trim() || null })}
          >
            Guardar
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" className="min-h-11 sm:min-h-9" disabled={ocupado || sinEstado} onClick={() => onAjuste({ musica_sonando: !sonando })}>
            {sonando ? <Pause className="size-4" /> : <Play className="size-4" />}
            {sonando ? 'Detener' : 'Reproducir'}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 sm:min-h-9"
            disabled={ocupado || sinEstado || !sonando}
            onClick={() => onAjuste({ saltar: true })}
          >
            <SkipForward className="size-4" /> Siguiente canción
          </Button>
          <div role="group" aria-label="Tema de la TV" className="ml-auto inline-flex rounded-lg border border-border p-0.5">
            {[
              { valor: 'claro' as const, texto: 'Claro', Icono: Sun },
              { valor: 'oscuro' as const, texto: 'Oscuro', Icono: Moon },
            ].map(({ valor, texto, Icono }) => {
              const elegido = (valor === 'oscuro') === oscuro;
              return (
                <button
                  key={valor}
                  type="button"
                  aria-pressed={elegido}
                  disabled={ocupado || sinEstado}
                  onClick={() => onAjuste({ tema: valor })}
                  className={cn(
                    'inline-flex min-h-10 items-center gap-1.5 rounded-md px-3 text-sm transition-colors duration-150 sm:min-h-8 disabled:opacity-50',
                    elegido ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Icono className="size-4" /> {texto}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Panel>
  );
}
