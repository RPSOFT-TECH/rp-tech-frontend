// Descarga de tablas para Excel en un solo lugar.
//
// RPT-S3-T16: antes se usaba la librería xlsx, que tiene fallas de seguridad
// sin corregir. Ahora se genera un CSV sin dependencias. Lleva BOM (U+FEFF) al
// inicio para que Excel lo abra como UTF-8 y muestre bien las tildes y la ñ
// (RPT-S2-T15). El separador es la coma, que es el de Excel en Perú.

type Celda = string | number | null | undefined;

const BOM = '﻿';

/** Escapa una celda: entre comillas si tiene coma, comillas o saltos de línea. */
export function celdaCsv(valor: Celda): string {
  const texto = valor === null || valor === undefined ? '' : String(valor);
  return /[",\r\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

/** Arma el contenido del CSV (con BOM y saltos de línea de Windows). */
export function contenidoCsv(cabeceras: string[], filas: Celda[][]): string {
  const lineas = [cabeceras, ...filas].map((fila) => fila.map(celdaCsv).join(','));
  return BOM + lineas.join('\r\n') + '\r\n';
}

/**
 * Descarga la tabla como CSV. El nombre de la hoja ya no aplica en CSV; se
 * mantiene el parámetro para no cambiar a quienes llaman. Si el nombre del
 * archivo termina en .xlsx se cambia a .csv.
 */
export function descargarHoja(nombreArchivo: string, _nombreHoja: string, cabeceras: string[], filas: Celda[][]) {
  const nombre = nombreArchivo.replace(/\.xlsx$/i, '.csv');
  const blob = new Blob([contenidoCsv(cabeceras, filas)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre.endsWith('.csv') ? nombre : `${nombre}.csv`;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  URL.revokeObjectURL(url);
}
