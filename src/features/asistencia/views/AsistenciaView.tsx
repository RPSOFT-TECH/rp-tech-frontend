'use client';

// Menú Asistencia (SINOT-S1-T12). Lo ven superadmin, gerente y coordinador.

import { Suspense, useSyncExternalStore } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { UserCheck } from 'lucide-react';
import { leerSesionEstable } from '@/lib/datos/actions';
import { useRegistrarTitulo } from '@/components/layout/header/PageTitleContext';
import { BandejaDia } from '../components/BandejaDia';
import { MemorandumsSinot } from '../components/MemorandumsSinot';
import { MensajesSinot } from '../components/MensajesSinot';
import { HistorialPersona } from '../components/HistorialPersona';
import { ConfiguracionSinot } from '../components/ConfiguracionSinot';

const PESTANAS = [
  { id: 'bandeja', label: 'Bandeja del día' },
  { id: 'mensajes', label: 'Mensajes' },
  { id: 'memorandums', label: 'Memorándums' },
  { id: 'historial', label: 'Historial por persona' },
  { id: 'configuracion', label: 'Configuración' },
] as const;

type Pestana = (typeof PESTANAS)[number]['id'];

export function AsistenciaView() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-muted-foreground">Cargando asistencia...</div>}>
      <Contenido />
    </Suspense>
  );
}

function Contenido() {
  const router = useRouter();
  const params = useSearchParams();
  const sesion = useSyncExternalStore(
    () => () => {},
    leerSesionEstable,
    () => null,
  );
  const roles = sesion?.rolesVigentes ?? [];
  const esGerencia = roles.includes('superadmin') || roles.includes('gerente');
  useRegistrarTitulo('Asistencia', 'Tardanzas, avisos y memorándums', UserCheck);
  const pedida = params.get('seccion') as Pestana | null;
  const seccion: Pestana = PESTANAS.some((p) => p.id === pedida) ? (pedida as Pestana) : 'bandeja';

  return (
    <div className="w-full">
      <div className="-mx-4 -mt-4 mb-4 border-b border-border bg-card px-4 sm:-mx-6 sm:-mt-6 sm:px-6">
        <div role="tablist" className="no-scrollbar mx-auto flex max-w-screen-2xl gap-6 overflow-x-auto">
          {PESTANAS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={seccion === p.id}
              onClick={() => router.push(p.id === 'bandeja' ? '/asistencia' : `/asistencia?seccion=${p.id}`)}
              className={`shrink-0 border-b-2 pt-3.5 pb-3 text-sm whitespace-nowrap transition-colors ${
                seccion === p.id ? 'border-primary font-semibold text-foreground' : 'border-transparent font-medium text-muted-foreground hover:text-foreground'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
      <div className="mx-auto w-full max-w-screen-2xl">
        {seccion === 'bandeja' && <BandejaDia />}
        {seccion === 'mensajes' && <MensajesSinot />}
        {seccion === 'memorandums' && <MemorandumsSinot esGerencia={esGerencia} />}
        {seccion === 'historial' && <HistorialPersona />}
        {seccion === 'configuracion' && <ConfiguracionSinot esGerencia={esGerencia} />}
      </div>
    </div>
  );
}
