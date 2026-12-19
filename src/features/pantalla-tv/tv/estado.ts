// Estado mínimo para dibujar las diapositivas de la TV de SIMON dentro de
// RP-TECH. Reemplaza a screenPlayerStore y simonModuleStore de SIMON con solo
// los campos que leen las diapositivas copiadas. En la vista previa la TV no
// rota sola: el admin elige la vista y la página.

import { create } from 'zustand';
import { DEFAULT_VIEWS_CONFIG, type SlideViewConfig, type SlideViewType } from './modelos';

interface RotationClock {
  elapsedMs: number;
  startedAt: number | null;
}

export interface EstadoTvPrevia {
  viewsConfig: SlideViewConfig[];
  currentViewIndex: number;
  currentSlide: number;
  totalSlides: number;
  isPaused: boolean;
  secondsPerSlide: number;
  isEditingServices: boolean;
  progressPercent: number;
  pageIndex: number;
  servicesPages: number;
  serviciosHoyPages: number;
  headerBadge: string | null;
  rotationClock: RotationClock;
  /** Mes fijado para la vista de puntualidad mensual (simon_configuracion). */
  mesPuntualidad: { anio: number; mes: number } | null;
  setHeaderBadge: (badge: string | null) => void;
  setServicesPages: (pages: number) => void;
  setServiciosHoyPages: (pages: number) => void;
  setPageIndex: (pageIndex: number) => void;
  mostrar: (vistas: SlideViewConfig[], tipo: SlideViewType) => void;
}

export const useScreenPlayerStore = create<EstadoTvPrevia>((set) => ({
  viewsConfig: [],
  currentViewIndex: 0,
  currentSlide: 1,
  totalSlides: 1,
  isPaused: true,
  secondsPerSlide: 10,
  isEditingServices: false,
  progressPercent: 0,
  pageIndex: 0,
  servicesPages: 1,
  serviciosHoyPages: 1,
  headerBadge: null,
  rotationClock: { elapsedMs: 0, startedAt: null },
  mesPuntualidad: null,
  setHeaderBadge: (headerBadge) => set({ headerBadge }),
  setServicesPages: (servicesPages) => set({ servicesPages: Math.max(1, servicesPages) }),
  setServiciosHoyPages: (serviciosHoyPages) => set({ serviciosHoyPages: Math.max(1, serviciosHoyPages) }),
  setPageIndex: (pageIndex) => set({ pageIndex: Math.max(0, pageIndex) }),
  mostrar: (vistas, tipo) => {
    const activas = vistas.filter((v) => v.active).sort((a, b) => a.order - b.order);
    const indice = Math.max(
      0,
      activas.findIndex((v) => v.tipo === tipo),
    );
    set({
      viewsConfig: vistas,
      currentViewIndex: indice,
      currentSlide: indice + 1,
      totalSlides: Math.max(1, activas.length),
      pageIndex: 0,
      servicesPages: 1,
      headerBadge: null,
    });
  },
}));

export function selectCurrentView({ viewsConfig, currentViewIndex }: EstadoTvPrevia): SlideViewConfig {
  const activas = viewsConfig.filter((v) => v.active).sort((a, b) => a.order - b.order);
  return activas[currentViewIndex] ?? activas[0] ?? viewsConfig[0] ?? DEFAULT_VIEWS_CONFIG[0];
}

export function getRotationElapsed(clock: RotationClock, now: number): number {
  return clock.elapsedMs + (clock.startedAt === null ? 0 : Math.max(0, now - clock.startedAt));
}

/** Lo único que la cabecera lee de simonModuleStore: el mes fijado de puntualidad. */
export function useSimonModuleStore<T>(selector: (s: { dataset: { configuracion: { mes_puntualidad_tv?: { anio: number; mes: number } | null } } }) => T): T {
  const mes = useScreenPlayerStore((s) => s.mesPuntualidad);
  return selector({ dataset: { configuracion: { mes_puntualidad_tv: mes } } });
}
