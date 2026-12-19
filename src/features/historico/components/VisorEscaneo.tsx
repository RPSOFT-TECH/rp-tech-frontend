'use client';

// Visor del escaneo con zoom, para leer el papel junto al formulario.
// Rueda del mouse o pellizco: zoom donde está el puntero. Arrastrar: mover.
// Doble clic: alternar entre "ajustar" y 2×. Botones para todo eso, girar
// y cambiar de página. Los PDF que aún no se convirtieron a imágenes se
// muestran con el visor del navegador, que ya trae su propio zoom.

import { useCallback, useEffect, useRef, useState, type PointerEvent as EventoPuntero } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Maximize, RotateCw, ZoomIn, ZoomOut } from 'lucide-react';
import { cn } from '@/lib/utils';

const ZOOM_MIN = 1;
const ZOOM_MAX = 6;
const PASO = 1.25;

interface Vista {
  zoom: number;
  x: number;
  y: number;
}
const AJUSTADO: Vista = { zoom: 1, x: 0, y: 0 };
const limitar = (z: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));

function Boton({ etiqueta, onClick, disabled, children }: { etiqueta: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      title={etiqueta}
      onClick={onClick}
      disabled={disabled}
      className="inline-flex size-11 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-muted disabled:opacity-40 sm:size-9 [&_svg]:size-4"
    >
      {children}
    </button>
  );
}

export function VisorEscaneo({
  paginas,
  esImagen,
  titulo,
  firmar,
  className,
}: {
  /** Rutas en Storage, una por página. */
  paginas: string[];
  esImagen: boolean;
  titulo: string;
  /** Devuelve el enlace firmado de una ruta (o null si falla). */
  firmar: (ruta: string) => Promise<string | null>;
  className?: string;
}) {
  const [pagina, setPagina] = useState(0);
  const [enlaces, setEnlaces] = useState<Record<string, string | null>>({});
  const [vista, setVista] = useState<Vista>(AJUSTADO);
  const [giro, setGiro] = useState(0);
  const marco = useRef<HTMLDivElement>(null);
  // Punteros activos (arrastre con uno, pellizco con dos).
  const punteros = useRef(new Map<number, { x: number; y: number }>());
  const pellizco = useRef<{ distancia: number; vista: Vista } | null>(null);

  const ruta = paginas[pagina];
  const enlace = ruta ? enlaces[ruta] : undefined;

  useEffect(() => {
    if (!ruta || ruta in enlaces) return;
    let vigente = true;
    firmar(ruta).then((url) => vigente && setEnlaces((previos) => ({ ...previos, [ruta]: url })));
    return () => {
      vigente = false;
    };
  }, [ruta, enlaces, firmar]);

  // Zoom manteniendo fijo el punto (px, py) del marco.
  const acercar = useCallback((factor: number, px?: number, py?: number) => {
    setVista((v) => {
      const zoom = limitar(v.zoom * factor);
      if (zoom === ZOOM_MIN) return AJUSTADO;
      const caja = marco.current?.getBoundingClientRect();
      const cx = px ?? (caja ? caja.width / 2 : 0);
      const cy = py ?? (caja ? caja.height / 2 : 0);
      const k = zoom / v.zoom;
      return { zoom, x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k };
    });
  }, []);

  // La rueda se escucha a mano (passive: false) para que no se mueva la página entera.
  useEffect(() => {
    const el = marco.current;
    if (!el || !esImagen) return;
    const rueda = (e: WheelEvent) => {
      e.preventDefault();
      const caja = el.getBoundingClientRect();
      acercar(e.deltaY < 0 ? PASO : 1 / PASO, e.clientX - caja.left, e.clientY - caja.top);
    };
    el.addEventListener('wheel', rueda, { passive: false });
    return () => el.removeEventListener('wheel', rueda);
  }, [acercar, esImagen]);

  const irA = (indice: number) => {
    setPagina(indice);
    setVista(AJUSTADO);
    setGiro(0);
  };

  const bajar = (e: EventoPuntero<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    punteros.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (punteros.current.size === 2) {
      const [a, b] = [...punteros.current.values()];
      pellizco.current = { distancia: Math.hypot(a.x - b.x, a.y - b.y), vista };
    }
  };
  const mover = (e: EventoPuntero<HTMLDivElement>) => {
    const antes = punteros.current.get(e.pointerId);
    if (!antes) return;
    punteros.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (punteros.current.size === 2 && pellizco.current) {
      const [a, b] = [...punteros.current.values()];
      const caja = marco.current!.getBoundingClientRect();
      const inicio = pellizco.current;
      const zoom = limitar(inicio.vista.zoom * (Math.hypot(a.x - b.x, a.y - b.y) / inicio.distancia));
      const cx = (a.x + b.x) / 2 - caja.left;
      const cy = (a.y + b.y) / 2 - caja.top;
      const k = zoom / inicio.vista.zoom;
      setVista(zoom === ZOOM_MIN ? AJUSTADO : { zoom, x: cx - (cx - inicio.vista.x) * k, y: cy - (cy - inicio.vista.y) * k });
      return;
    }
    if (vista.zoom > ZOOM_MIN) setVista((v) => ({ ...v, x: v.x + e.clientX - antes.x, y: v.y + e.clientY - antes.y }));
  };
  const soltar = (e: EventoPuntero<HTMLDivElement>) => {
    punteros.current.delete(e.pointerId);
    if (punteros.current.size < 2) pellizco.current = null;
  };

  return (
    <div className={cn('flex min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-card', className)}>
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border px-2 py-1.5">
        {paginas.length > 1 && (
          <>
            <Boton etiqueta="Página anterior" disabled={pagina === 0} onClick={() => irA(pagina - 1)}>
              <ChevronLeft />
            </Boton>
            <span className="min-w-16 text-center text-xs font-semibold tabular-nums">
              Pág. {pagina + 1}/{paginas.length}
            </span>
            <Boton etiqueta="Página siguiente" disabled={pagina === paginas.length - 1} onClick={() => irA(pagina + 1)}>
              <ChevronRight />
            </Boton>
            <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
          </>
        )}
        {esImagen && (
          <>
            <Boton etiqueta="Alejar" disabled={vista.zoom <= ZOOM_MIN} onClick={() => acercar(1 / PASO)}>
              <ZoomOut />
            </Boton>
            <span className="w-12 text-center text-xs font-semibold tabular-nums" aria-live="polite">
              {Math.round(vista.zoom * 100)}%
            </span>
            <Boton etiqueta="Acercar" disabled={vista.zoom >= ZOOM_MAX} onClick={() => acercar(PASO)}>
              <ZoomIn />
            </Boton>
            <Boton etiqueta="Ajustar al ancho" disabled={vista.zoom === ZOOM_MIN && vista.x === 0} onClick={() => setVista(AJUSTADO)}>
              <Maximize />
            </Boton>
            <Boton
              etiqueta="Girar"
              onClick={() => {
                setGiro((g) => (g + 90) % 360);
                setVista(AJUSTADO);
              }}
            >
              <RotateCw />
            </Boton>
          </>
        )}
        {enlace && (
          <a
            href={enlace}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-primary hover:bg-muted sm:min-h-9"
          >
            Abrir aparte <ExternalLink className="size-3.5" />
          </a>
        )}
      </div>
      <div
        ref={marco}
        className={cn(
          'relative min-h-0 flex-1 touch-none overflow-hidden bg-muted/40 select-none',
          esImagen && (vista.zoom > ZOOM_MIN ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'),
        )}
        onPointerDown={esImagen ? bajar : undefined}
        onPointerMove={esImagen ? mover : undefined}
        onPointerUp={esImagen ? soltar : undefined}
        onPointerCancel={esImagen ? soltar : undefined}
        onDoubleClick={(e) => {
          if (!esImagen) return;
          const caja = e.currentTarget.getBoundingClientRect();
          if (vista.zoom > ZOOM_MIN) setVista(AJUSTADO);
          else acercar(2, e.clientX - caja.left, e.clientY - caja.top);
        }}
      >
        {enlace === undefined ? (
          <p className="p-4 text-sm text-muted-foreground">Cargando escaneo…</p>
        ) : enlace === null ? (
          <p className="p-4 text-sm text-muted-foreground">No se pudo abrir el escaneo.</p>
        ) : esImagen ? (
          <div
            className="absolute top-0 left-0 w-full origin-top-left will-change-transform"
            style={{ transform: `translate(${vista.x}px, ${vista.y}px) scale(${vista.zoom})` }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={enlace}
              alt={`${titulo}, página ${pagina + 1}`}
              draggable={false}
              className="block w-full transition-transform duration-200"
              style={{ transform: giro ? `rotate(${giro}deg)` : undefined }}
            />
          </div>
        ) : (
          <iframe src={enlace} title={titulo} className="size-full border-0" />
        )}
      </div>
    </div>
  );
}
