// RPT-S6-T04: prioridad del caso en cuatro niveles (decisiones del Sprint 6).
// normal y urgente son los valores de antes: se muestran con su nombre nuevo.

export type NivelPrioridad = 'critica' | 'alta' | 'media' | 'programada';

export const NIVELES_PRIORIDAD: {
  value: NivelPrioridad;
  label: string;
  plazo: string;
  ayuda: string;
  tono?: 'alerta';
}[] = [
  { value: 'critica', label: 'Crítica', plazo: 'Mismo día', ayuda: 'Máquina parada y entrega comprometida', tono: 'alerta' },
  { value: 'alta', label: 'Alta', plazo: '24 horas', ayuda: 'Máquina parada', tono: 'alerta' },
  { value: 'media', label: 'Media', plazo: '48 a 72 horas', ayuda: 'Imprime con falla' },
  { value: 'programada', label: 'Programada', plazo: 'Según agenda', ayuda: 'Mantenimiento, instalación, capacitación o perfilación' },
];

export function nivelPrioridad(valor: string | null | undefined): NivelPrioridad {
  if (valor === 'urgente') return 'alta';
  if (valor === 'normal' || !valor) return 'media';
  return valor as NivelPrioridad;
}

export function etiquetaPrioridad(valor: string | null | undefined): string {
  const nivel = nivelPrioridad(valor);
  return NIVELES_PRIORIDAD.find((n) => n.value === nivel)?.label ?? 'Media';
}

/** 1 crítica, 2 alta, 3 media, 4 programada: el orden de la lista de casos. */
export function rangoPrioridad(valor: string | null | undefined): number {
  return ['critica', 'alta', 'media', 'programada'].indexOf(nivelPrioridad(valor)) + 1;
}

/** Días completos desde la fecha de registro hasta hoy (o hasta el cierre). */
export function diasAbierto(creadoEn: string, hasta?: string | null): number {
  const fin = hasta ? new Date(hasta).getTime() : Date.now();
  return Math.max(0, Math.floor((fin - new Date(creadoEn).getTime()) / 86_400_000));
}
