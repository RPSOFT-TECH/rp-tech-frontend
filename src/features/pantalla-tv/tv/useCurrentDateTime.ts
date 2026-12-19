'use client';

import { useState, useEffect } from 'react';

/**
 * Formats a Date object into SIMON TV standard format: "DD mmm YYYY · HH:mm"
 * Example: "23 nov 2026 · 18:09"
 */
export function formatSimonDateTime(date: Date = new Date()): string {
  const day = date.getDate().toString().padStart(2, '0');
  const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const month = months[date.getMonth()];
  const year = date.getFullYear();
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');

  return `${day} ${month} ${year} · ${hours}:${minutes}`;
}

/**
 * Fecha y hora actual, actualizada cada 10 segundos. En RP-TECH la TV solo se
 * dibuja en el navegador (dentro del marco de la vista previa), así que puede
 * empezar con la hora del momento.
 */
export function useCurrentDateTime(): string {
  const [dateTimeStr, setDateTimeStr] = useState<string>(() => formatSimonDateTime(new Date()));

  useEffect(() => {
    const interval = setInterval(() => {
      setDateTimeStr(formatSimonDateTime(new Date()));
    }, 10000);

    return () => clearInterval(interval);
  }, []);

  return dateTimeStr;
}
