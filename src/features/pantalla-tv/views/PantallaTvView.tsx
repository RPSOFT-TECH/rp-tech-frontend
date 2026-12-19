'use client';

// Menú Pantalla TV (SIMON dentro de RP-TECH). Lo ven superadmin, gerente y
// coordinador. La TV sigue en SIMON (/pantalla/{codigo}); aquí se controla
// y se carga su contenido sobre la misma base.

import { Suspense, useEffect, useState, useSyncExternalStore } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Tv } from 'lucide-react';
import { leerSesionEstable } from '@/lib/datos/actions';
import { pantallas, type PantallaTv } from '@/lib/datos/simon';
import { useRegistrarTitulo } from '@/components/layout/header/PageTitleContext';
import { CustomSelect } from '@/components/ui/custom-select';
import { AvisoError, Esqueleto, EstadoVacio } from '@/components/panel';
import { ControlTv } from '../components/ControlTv';
import { ServiciosTv } from '../components/ServiciosTv';
import { MetaTv } from '../components/contenido/MetaTv';
import { AnunciosTv } from '../components/contenido/AnunciosTv';
import { ActividadesTv } from '../components/contenido/ActividadesTv';
import { CompararTv } from '../components/CompararTv';
import { ConfiguracionTv } from '../components/ConfiguracionTv';

const PESTANAS = [
  { id: 'control', label: 'Control' },
  { id: 'servicios', label: 'Servicios' },
  { id: 'meta', label: 'Meta del mes' },
  { id: 'anuncios', label: 'Anuncios' },
  { id: 'actividades', label: 'Actividades' },
  { id: 'comparar', label: 'Comparar' },
  { id: 'configuracion', label: 'Configuración' },
] as const;

type Pestana = (typeof PESTANAS)[number]['id'];

export function PantallaTvView() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-muted-foreground">Cargando pantalla TV...</div>}>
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
  useRegistrarTitulo('Pantalla TV', 'Control y contenido de la TV de la sala', Tv);

  const [lista, setLista] = useState<PantallaTv[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    pantallas().then((r) => (r.ok ? setLista(r.datos) : setError(r.error)));
  }, []);

  const pedida = params.get('seccion') as Pestana | null;
  const seccion: Pestana = PESTANAS.some((p) => p.id === pedida) ? (pedida as Pestana) : 'control';
  const codigoPedido = params.get('tv');
  const pantalla = lista?.find((p) => p.codigo === codigoPedido) ?? lista?.find((p) => p.activa) ?? lista?.[0] ?? null;

  const ir = (cambios: { seccion?: Pestana; tv?: string }) => {
    const q = new URLSearchParams(params.toString());
    if (cambios.seccion) {
      if (cambios.seccion === 'control') q.delete('seccion');
      else q.set('seccion', cambios.seccion);
    }
    if (cambios.tv) q.set('tv', cambios.tv);
    const texto = q.toString();
    router.push(texto ? `/pantalla-tv?${texto}` : '/pantalla-tv');
  };

  return (
    // Fondo blanco plano en toda el área, como el admin de SIMON.
    <div className="-mx-4 -my-4 flex-1 bg-card sm:-mx-6 sm:-my-6">
      <div className="mb-4 border-b border-border px-4 sm:px-6">
        <div role="tablist" className="no-scrollbar mx-auto flex max-w-screen-2xl gap-6 overflow-x-auto">
          {PESTANAS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={seccion === p.id}
              onClick={() => ir({ seccion: p.id })}
              className={`shrink-0 border-b-2 pt-3.5 pb-3 text-sm whitespace-nowrap transition-colors ${
                seccion === p.id ? 'border-primary font-semibold text-foreground' : 'border-transparent font-medium text-muted-foreground hover:text-foreground'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
      <div className="mx-auto w-full max-w-screen-2xl space-y-4 px-4 pb-6 sm:px-6">
        <AvisoError texto={error} />
        {lista && lista.length > 1 && pantalla && (
          <div className="w-64">
            <CustomSelect
              id="pantalla_tv"
              label="Pantalla"
              value={pantalla.codigo}
              onChange={(codigo) => ir({ tv: codigo })}
              options={lista.map((p) => ({
                value: p.codigo,
                label: `${p.codigo}${p.activa ? '' : ' (inactiva)'}`,
              }))}
            />
          </div>
        )}
        {!lista ? (
          !error && <Esqueleto filas={4} />
        ) : !pantalla ? (
          <EstadoVacio
            icono={<Tv />}
            titulo="No hay pantallas registradas"
            descripcion="Se crean desde Administración → Usuarios y roles, al vincular la cuenta de una TV."
          />
        ) : (
          <>
            {seccion === 'control' && <ControlTv key={pantalla.id} pantalla={pantalla} esGerencia={esGerencia} />}
            {seccion === 'servicios' && <ServiciosTv key={pantalla.id} pantalla={pantalla} />}
            {seccion === 'meta' && <MetaTv />}
            {seccion === 'anuncios' && <AnunciosTv />}
            {seccion === 'actividades' && <ActividadesTv />}
            {seccion === 'comparar' && <CompararTv key={pantalla.id} pantalla={pantalla} />}
            {seccion === 'configuracion' && <ConfiguracionTv key={pantalla.id} pantalla={pantalla} esGerencia={esGerencia} />}
          </>
        )}
      </div>
    </div>
  );
}
