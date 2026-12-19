'use client';

// Control en vivo de la TV, con la estructura del admin de SIMON: franja de
// estado arriba, control remoto y saltos a la izquierda, secuencia de vistas
// a la derecha. Cada botón es una orden (simon_orden) o un ajuste
// (simon_ajustar_pantalla); la TV la toma en su siguiente lectura.

import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Clock, Moon, Music, Palette, Pause, Play, RotateCcw, SkipForward, Sun, Tv } from 'lucide-react';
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
        titulo={
          <>
            <Tv />
            <span>Estado de transmisión</span>
            <span className="text-border">·</span>
            <span className="font-mono text-foreground normal-case">{pantalla.codigo}</span>
          </>
        }
        datos={[
          {
            etiqueta: 'Vista actual',
            valor: estado?.vista_actual ? NOMBRE_VISTA[estado.vista_actual] : 'Sin datos',
            detalle: posicion ? `Diapositiva ${posicion} de ${activas.length}` : 'La TV aún no reporta',
            icono: <Tv />,
            tonoIcono: 'primario',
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
            valor: actual ? `${actual.segundos} seg` : '—',
            detalle: `Ciclo total ${ciclo}s`,
            icono: <Clock />,
            mono: true,
          },
          {
            etiqueta: 'Auto-reanudación',
            valor: minutosPausa ? `${minutosPausa} min` : '—',
            detalle: 'Tras una pausa manual',
            icono: <RotateCcw />,
            mono: true,
          },
        ]}
      />
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-stretch">
        <div className="space-y-4">
          <ControlRemoto enPausa={enPausa} ocupado={ocupado} activas={activas} actual={estado?.vista_actual ?? null} onOrden={orden} />
          <Musica estado={estado} ocupado={ocupado} onAjuste={ajuste} />
          <TemaTv estado={estado} ocupado={ocupado} onAjuste={ajuste} />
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
  const lado = cn(redondo, 'size-[52px] bg-muted text-foreground/80 hover:bg-accent hover:text-accent-foreground dark:bg-white/10 dark:hover:bg-white/15');
  return (
    <Panel titulo="Comandos de control remoto">
      <div className="flex items-center justify-center gap-4 py-1">
        <button type="button" aria-label="Vista anterior" title="Anterior" disabled={ocupado} onClick={() => onOrden('anterior')} className={lado}>
          <ChevronLeft className="size-6" />
        </button>
        <button
          type="button"
          aria-label={enPausa ? 'Reanudar la rotación' : 'Pausar la rotación'}
          title={enPausa ? 'Reanudar' : 'Pausar'}
          disabled={ocupado}
          onClick={() => onOrden(enPausa ? 'play' : 'pausa')}
          className={cn(
            redondo,
            'size-[68px] text-white shadow-sm',
            enPausa ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-primary text-primary-foreground hover:bg-primary/90',
          )}
        >
          {enPausa ? <Play className="size-7 translate-x-0.5 fill-current" /> : <Pause className="size-7 fill-current" />}
        </button>
        <button type="button" aria-label="Vista siguiente" title="Siguiente" disabled={ocupado} onClick={() => onOrden('siguiente')} className={lado}>
          <ChevronRight className="size-6" />
        </button>
      </div>
      <p className="mt-4 mb-2 text-[11px] font-medium text-muted-foreground uppercase">Saltar directamente a diapositiva activa:</p>
      {activas.length === 0 ? (
        <p className="text-xs text-muted-foreground">No hay vistas activas. Actívalas en la secuencia.</p>
      ) : (
        <div className="grid grid-cols-2 gap-1.5">
          {activas.map((v, i) => {
            const enTv = v.vista === actual;
            return (
              <button
                key={v.vista}
                type="button"
                aria-pressed={enTv}
                title={NOMBRE_VISTA[v.vista]}
                disabled={ocupado}
                onClick={() => onOrden('ir_a', v.vista)}
                className={cn(
                  'flex min-h-11 items-center justify-between gap-1 rounded-lg px-2.5 text-left text-xs transition-colors duration-150 sm:min-h-8 disabled:opacity-50',
                  enTv
                    ? 'bg-primary font-semibold text-primary-foreground'
                    : 'bg-muted font-medium text-muted-foreground hover:bg-accent hover:text-foreground dark:bg-white/[0.07] dark:hover:bg-white/12',
                )}
              >
                <span className="min-w-0 truncate">
                  {i + 1}. {CORTO[v.vista]}
                </span>
                {enTv && <ArrowRight aria-label="En la TV" className="size-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </Panel>
  );
}

// Nombres cortos de los botones de salto, como en SIMON.
const CORTO: Record<VistaTv, string> = {
  programacion: 'Servicios',
  proximos_servicios: 'Próximos serv.',
  puntualidad_dia: 'Punt. hoy',
  puntualidad_semana: 'Punt. semana',
  puntualidad_mes: 'Punt. mes',
  anuncios: 'Anuncio',
  meta: 'Meta',
  actividades: 'Actividades',
};

function Musica({ estado, ocupado, onAjuste }: { estado: EstadoTv | null; ocupado: boolean; onAjuste: (a: AjustesTv) => void }) {
  const [lista, setLista] = useState(estado?.musica_lista ?? '');
  const sonando = !!estado?.musica_sonando;
  const sinEstado = !estado;
  return (
    <Panel
      titulo="Música de fondo"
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
        </div>
      </div>
    </Panel>
  );
}

function TemaTv({ estado, ocupado, onAjuste }: { estado: EstadoTv | null; ocupado: boolean; onAjuste: (a: AjustesTv) => void }) {
  const oscuro = estado?.tema === 'oscuro';
  const opciones = [
    { valor: 'claro' as const, texto: 'Claro', icono: <Sun className="size-4 text-amber-500" /> },
    { valor: 'oscuro' as const, texto: 'Oscuro', icono: <Moon className="size-4 text-indigo-500" /> },
  ];
  return (
    <Panel
      titulo="Tema de la TV"
      icono={<Palette />}
      acciones={<span className="text-[11px] font-medium text-muted-foreground">{oscuro ? 'Oscuro' : 'Claro'}</span>}
    >
      <div role="group" aria-label="Tema de la TV" className="grid grid-cols-2 gap-2">
        {opciones.map((o) => {
          const elegido = (o.valor === 'oscuro') === oscuro;
          return (
            <button
              key={o.valor}
              type="button"
              aria-pressed={elegido}
              disabled={ocupado || !estado}
              onClick={() => onAjuste({ tema: o.valor })}
              className={cn(
                'flex min-h-11 items-center justify-center gap-2 rounded-lg border px-2.5 text-sm font-medium transition-colors duration-150 sm:min-h-9 disabled:opacity-50',
                elegido ? 'border-primary bg-primary/5 text-foreground' : 'border-border bg-card text-muted-foreground hover:border-foreground/30',
              )}
            >
              {o.icono}
              {o.texto}
            </button>
          );
        })}
      </div>
    </Panel>
  );
}
