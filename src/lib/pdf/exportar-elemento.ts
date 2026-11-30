// Vista previa del reporte como PDF, sin librerías.
//
// RPT-S3-T17: antes se usaban jspdf y html2canvas solo para esto (una captura
// del elemento convertida en imagen dentro de un PDF). Ahora se usa la
// impresión del navegador: se copia el elemento a un iframe oculto con los
// mismos estilos de la página y se abre el diálogo de impresión, donde se
// elige "Guardar como PDF". El texto queda como texto (se puede buscar y
// copiar) y el archivo pesa mucho menos.
//
// El PDF oficial que recibe el cliente no sale de aquí: lo genera la función
// reporte-pdf del backend al cerrar el reporte.

/** Abre el diálogo de impresión solo con el contenido del elemento. */
export function exportarElementoPdf(elemento: HTMLElement, nombreArchivo: string): Promise<void> {
  return new Promise((resolve) => {
    const marco = document.createElement('iframe');
    marco.setAttribute('aria-hidden', 'true');
    marco.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    document.body.appendChild(marco);

    const doc = marco.contentDocument;
    const ventana = marco.contentWindow;
    if (!doc || !ventana) {
      marco.remove();
      resolve();
      return;
    }

    // Mismos estilos que la página (Tailwind, fuentes y variables de color).
    const estilos = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
      .map((nodo) => nodo.outerHTML)
      .join('\n');
    const clase = document.documentElement.className;
    // El navegador propone el título como nombre del archivo al guardar.
    const titulo = nombreArchivo.replace(/\.pdf$/i, '');

    doc.open();
    doc.write(`<!doctype html><html class="${clase}"><head><meta charset="utf-8"><title>${titulo
      .replace(/</g, '&lt;')}</title>${estilos}<style>@page{margin:12mm}body{background:#fff}</style></head><body></body></html>`);
    doc.close();
    doc.body.appendChild(doc.importNode(elemento, true));

    const terminar = () => {
      marco.remove();
      resolve();
    };

    // Se espera a que carguen hojas de estilo y fuentes antes de imprimir.
    const imprimir = () => {
      ventana.focus();
      ventana.addEventListener('afterprint', terminar, { once: true });
      ventana.print();
      // Algunos navegadores móviles no disparan afterprint.
      setTimeout(terminar, 60_000);
    };
    if (doc.readyState === 'complete') setTimeout(imprimir, 300);
    else marco.addEventListener('load', () => setTimeout(imprimir, 300), { once: true });
  });
}
