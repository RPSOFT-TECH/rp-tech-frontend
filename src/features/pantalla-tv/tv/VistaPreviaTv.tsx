'use client';

// Vista previa de la TV dentro de RP-TECH: las mismas diapositivas de SIMON,
// con los datos reales de la pantalla elegida. No rota sola: se elige la
// vista y la página. Se actualiza cada 15 s, como la TV.

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { AvisoError, Esqueleto } from '@/components/panel';
import type { PantallaTv } from '@/lib/datos/simon';
import { ScreenHeader } from './layout/ScreenHeader';
import { MarcoTv } from './MarcoTv';
import { selectCurrentView, useScreenPlayerStore } from './estado';
import type { SlideViewConfig, SlideViewType } from './modelos';
import {
  leerActividades,
  leerAnuncios,
  leerFijados,
  leerMeta,
  leerProgramacion,
  leerPuntualidadDia,
  leerPuntualidadMes,
  leerPuntualidadSemanas,
  leerVistas,
} from './datos';
import { ServicesSlideV2 } from './slides/ServicesSlideV2';
import { UpcomingServicesSlideV2 } from './slides/UpcomingServicesSlideV2';
import { PunctualityTodaySlideV2 } from './slides/PunctualityTodaySlideV2';
import { PunctualityWeekSlideV2 } from './slides/PunctualityWeekSlideV2';
import { PunctualityMonthSlideV2 } from './slides/PunctualityMonthSlideV2';
import { GoalSlide } from './slides/GoalSlide';
import { AnnouncementSlide } from './slides/AnnouncementSlide';
import { ActivitiesSlide } from './slides/ActivitiesSlide';

const REFRESCO_MS = 15_000;

/** Lee lo que necesita la vista elegida y devuelve la diapositiva lista para dibujar. */
async function diapositiva(tipo: SlideViewType, codigo: string): Promise<ReactNode> {
  const fijados = await leerFijados();
  useScreenPlayerStore.setState({ mesPuntualidad: fijados.mes });
  switch (tipo) {
    case 'servicios':
      return <ServicesSlideV2 data={await leerProgramacion(codigo)} />;
    case 'proximos_servicios':
      return <UpcomingServicesSlideV2 data={await leerProgramacion(codigo)} />;
    case 'puntualidad':
      return <PunctualityTodaySlideV2 data={await leerPuntualidadDia(codigo)} />;
    case 'puntualidad_semana': {
      const semanas = await leerPuntualidadSemanas(codigo, fijados.semanas);
      return semanas.length ? <PunctualityWeekSlideV2 data={semanas[0]} weeks={semanas} /> : <SinDatos texto="Sin semanas para mostrar." />;
    }
    case 'puntualidad_mes':
      return <PunctualityMonthSlideV2 data={await leerPuntualidadMes(fijados.mes)} />;
    case 'meta': {
      const meta = await leerMeta();
      return meta ? <GoalSlide data={meta} /> : <SinDatos texto="No hay meta cargada para este mes." />;
    }
    case 'anuncio':
      return <AnnouncementSlide announcements={await leerAnuncios()} />;
    case 'actividades':
      return <ActivitiesSlide data={await leerActividades(fijados.disponible)} />;
    default:
      return <SinDatos texto="Esta vista no existe en RP-TECH." />;
  }
}

function SinDatos({ texto }: { texto: string }) {
  return <div className="grid flex-1 place-items-center text-3xl font-semibold text-slate-400">{texto}</div>;
}

export function VistaPreviaTv({ pantalla, oscuro = false }: { pantalla: PantallaTv; oscuro?: boolean }) {
  const [vistas, setVistas] = useState<SlideViewConfig[] | null>(null);
  const [contenido, setContenido] = useState<ReactNode>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const pedido = useRef(0);
  const { vista, pagina, paginas } = useScreenPlayerStore(useShallow((s) => ({ vista: selectCurrentView(s), pagina: s.pageIndex, paginas: s.servicesPages })));

  useEffect(() => {
    let vigente = true;
    leerVistas(pantalla.id)
      .then((lista) => {
        if (!vigente) return;
        setVistas(lista);
        const primera = lista.filter((v) => v.active).sort((a, b) => a.order - b.order)[0] ?? lista[0];
        useScreenPlayerStore.getState().mostrar(lista, primera.tipo);
      })
      .catch((e: Error) => vigente && setError(e.message));
    return () => {
      vigente = false;
    };
  }, [pantalla.id]);

  const tipo = vistas ? vista.tipo : null;

  const leer = useCallback(async () => {
    if (!tipo) return;
    // Si mientras tanto se eligió otra vista, esta respuesta ya no se muestra.
    const numero = ++pedido.current;
    setCargando(true);
    try {
      const nuevo = await diapositiva(tipo, pantalla.codigo);
      if (numero !== pedido.current) return;
      setContenido(nuevo);
      setError(null);
    } catch (e) {
      if (numero === pedido.current) setError(e instanceof Error ? e.message : 'No se pudo leer la vista.');
    } finally {
      if (numero === pedido.current) setCargando(false);
    }
  }, [tipo, pantalla.codigo]);

  useEffect(() => {
    let vigente = true;
    const tick = () => vigente && document.visibilityState === 'visible' && void leer();
    tick();
    const reloj = window.setInterval(tick, REFRESCO_MS);
    return () => {
      vigente = false;
      window.clearInterval(reloj);
    };
  }, [leer]);

  if (!vistas) return error ? <AvisoError texto={error} /> : <Esqueleto filas={4} />;

  // Se muestran todas las vistas: las apagadas también, para revisarlas antes de activarlas.
  const elegir = (t: SlideViewType) => {
    if (t === tipo) return;
    const lista = vistas.map((v) => (v.tipo === t ? { ...v, active: true } : v));
    setContenido(null);
    useScreenPlayerStore.getState().mostrar(lista, t);
  };
  const ordenadas = [...vistas].sort((a, b) => Number(b.active) - Number(a.active) || a.order - b.order);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Vista de la TV" className="flex flex-wrap gap-1.5">
          {ordenadas.map((v) => {
            const elegida = v.tipo === tipo;
            return (
              <button
                key={v.tipo}
                type="button"
                role="tab"
                aria-selected={elegida}
                onClick={() => elegir(v.tipo)}
                title={v.active ? undefined : 'Apagada en la secuencia: la TV no la muestra'}
                className={cn(
                  'min-h-11 rounded-full border px-3 text-sm font-medium transition-colors duration-150 sm:min-h-8',
                  elegida ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background hover:bg-muted',
                  !v.active && !elegida && 'border-dashed text-muted-foreground',
                )}
              >
                {v.title}
              </button>
            );
          })}
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          {paginas > 1 && (
            <>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-11 sm:size-8"
                aria-label="Página anterior"
                disabled={pagina === 0}
                onClick={() => useScreenPlayerStore.getState().setPageIndex(pagina - 1)}
              >
                <ChevronLeft className="size-4" />
              </Button>
              <span className="min-w-14 text-center text-sm tabular-nums text-muted-foreground">
                {Math.min(pagina + 1, paginas)} / {paginas}
              </span>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-11 sm:size-8"
                aria-label="Página siguiente"
                disabled={pagina >= paginas - 1}
                onClick={() => useScreenPlayerStore.getState().setPageIndex(pagina + 1)}
              >
                <ChevronRight className="size-4" />
              </Button>
            </>
          )}
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-11 sm:size-8"
            aria-label="Actualizar"
            disabled={cargando}
            onClick={() => void leer()}
          >
            <RefreshCw className={cn('size-4', cargando && 'animate-spin')} />
          </Button>
        </div>
      </div>
      <AvisoError texto={error} />
      <MarcoTv oscuro={oscuro} titulo={vista.title}>
        <div className="flex h-dvh w-full flex-col overflow-hidden bg-white text-slate-900">
          <ScreenHeader title={vista.title} />
          <main className="mx-auto flex min-h-0 w-full max-w-[1920px] flex-1 flex-col overflow-hidden px-3 py-2 sm:px-6 xl:py-3">{contenido}</main>
        </div>
      </MarcoTv>
    </div>
  );
}
