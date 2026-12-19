'use client';

// Marco de 1920×1080 para dibujar la TV de SIMON dentro del admin. Es un
// iframe del mismo sitio, vacío, donde React dibuja con un portal: así las
// medidas de las diapositivas (md:, xl:, vw) se calculan como en la TV real y
// no hace falta otra sesión. Luego el marco se reduce al ancho disponible.

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import localFont from 'next/font/local';
import './tv.css';

const montserrat = localFont({ src: './fuentes/Montserrat-Variable.ttf', variable: '--font-montserrat', display: 'swap' });

const ANCHO = 1920;
const ALTO = 1080;

/** Copia al iframe los estilos de la página (Tailwind, fuentes y tv.css), y los vuelve a copiar si cambian. */
function copiarEstilos(destino: Document) {
  const copiar = () => {
    destino.head.querySelectorAll('[data-copia]').forEach((n) => n.remove());
    document.head.querySelectorAll('style, link[rel="stylesheet"]').forEach((nodo) => {
      const copia = nodo.cloneNode(true) as HTMLElement;
      copia.setAttribute('data-copia', '');
      destino.head.appendChild(copia);
    });
  };
  copiar();
  const observador = new MutationObserver(copiar);
  observador.observe(document.head, { childList: true, subtree: true, characterData: true });
  return () => observador.disconnect();
}

export function MarcoTv({ oscuro, titulo, children }: { oscuro: boolean; titulo: string; children: ReactNode }) {
  const caja = useRef<HTMLDivElement>(null);
  const soltarEstilos = useRef<(() => void) | null>(null);
  const [cuerpo, setCuerpo] = useState<HTMLElement | null>(null);
  const [escala, setEscala] = useState(0);

  // El iframe vacío ya cargó: se marca, se le pasan los estilos y React empieza a dibujar dentro.
  const preparar = (marco: HTMLIFrameElement) => {
    const doc = marco.contentDocument;
    if (!doc?.body) return;
    doc.documentElement.lang = 'es';
    doc.documentElement.setAttribute('data-tv-previa', '');
    doc.body.className = montserrat.variable;
    soltarEstilos.current?.();
    soltarEstilos.current = copiarEstilos(doc);
    setCuerpo(doc.body);
  };

  useEffect(() => () => soltarEstilos.current?.(), []);

  useEffect(() => {
    cuerpo?.ownerDocument.documentElement.setAttribute('data-screen-theme', oscuro ? 'dark' : 'light');
  }, [cuerpo, oscuro]);

  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    const medir = () => setEscala(el.clientWidth / ANCHO);
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  return (
    <div ref={caja} className="relative w-full overflow-hidden rounded-lg border border-border bg-muted" style={{ height: ALTO * escala }}>
      <iframe
        onLoad={(e) => preparar(e.currentTarget)}
        title={`Vista previa de la TV: ${titulo}`}
        srcDoc="<!doctype html><html><head><meta charset='utf-8'></head><body></body></html>"
        width={ANCHO}
        height={ALTO}
        tabIndex={-1}
        className="absolute top-0 left-0 origin-top-left border-0"
        style={{ transform: `scale(${escala})` }}
      />
      {cuerpo && createPortal(children, cuerpo)}
    </div>
  );
}
