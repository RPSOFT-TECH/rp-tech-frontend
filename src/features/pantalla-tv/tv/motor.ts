// Funciones de fecha y texto de la TV de SIMON (copiadas de
// simon-front/infrastructure/mocks/sprint2/attendanceEngine.ts, sin cambios).

const LIMA_TZ = 'America/Lima';

export function limaTodayKey(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: LIMA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '12';
  const day = parts.find((p) => p.type === 'day')?.value ?? '04';
  return `${year}-${month}-${day}`;
}

/**
 * Formatea minutos de tardanza:
 * - < 60: "12 min" (compacto: "12m")
 * - >= 60: "1 hora y 6 minutos" (compacto: "1h 6m")
 */
export function formatTardinessMinutes(minutes: number | null | undefined, compact = false): string {
  const total = Math.max(0, Math.round(minutes ?? 0));
  if (total < 60) {
    return compact ? `${total}m` : `${total} min`;
  }
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (compact) {
    return m === 0 ? `${h}h` : `${h}h ${m}m`;
  }
  const hLabel = h === 1 ? '1 hora' : `${h} horas`;
  if (m === 0) return hLabel;
  const mLabel = m === 1 ? '1 minuto' : `${m} minutos`;
  return `${hLabel} y ${mLabel}`;
}

export function parseDateUTC(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

export function formatDateUTC(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(iso: string, days: number): string {
  const dt = parseDateUTC(iso);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatDateUTC(dt);
}

/** 1 = Lunes .. 6 = Sábado, 7 = Domingo */
export function isoWeekday(iso: string): number {
  const day = parseDateUTC(iso).getUTCDay();
  return day === 0 ? 7 : day;
}

export function mondayOfWeek(iso: string): string {
  const wd = isoWeekday(iso);
  return addDaysISO(iso, -(wd - 1));
}

// La ciudad va entre paréntesis al final del nombre del cliente: "Ciro (Gamarra)".
export function splitClientCity(name: string): { client: string; city: string } {
  const trimmed = name.trim();
  const match = trimmed.match(/^(.+?)\s*\(([^()]+)\)$/);
  return match ? { client: match[1].trim(), city: match[2].trim() } : { client: trimmed, city: '' };
}

export function cleanClientName(name: string): string {
  return name
    .replace(/\b(S\.?\s*A\.?\s*C\.?|S\.?\s*R\.?\s*L\.?|E\.?\s*I\.?\s*R\.?\s*L\.?|S\.?\s*A\.?)\.?$/i, '')
    .trim()
    .replace(/[\s,.-]+$/, '');
}

export function shortNovedadMotivo(motivo: string | null | undefined): string {
  if (!motivo) return 'No aplica';
  const lower = motivo.toLowerCase();
  if (lower.startsWith('vac')) return 'Vac.';
  if (lower.startsWith('perm')) return 'Perm.';
  if (lower.startsWith('lic')) return 'Lic.';
  if (lower.startsWith('fer')) return 'Feriado';
  return motivo;
}
