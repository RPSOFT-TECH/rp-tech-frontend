'use client';

// Contenido que muestra la TV: meta del mes, anuncios, cinta de avisos y
// actividades internas. Coordinación y gerencia lo cargan (simon_puede_escribir).

import { useState } from 'react';
import { Segmentado } from '@/components/ui/segmentado';
import { MetaTv } from './contenido/MetaTv';
import { AnunciosTv } from './contenido/AnunciosTv';
import { CintaTv } from './contenido/CintaTv';
import { ActividadesTv } from './contenido/ActividadesTv';

type Parte = 'meta' | 'anuncios' | 'cinta' | 'actividades';

export function ContenidoTv() {
  const [parte, setParte] = useState<Parte>('meta');
  return (
    <div className="space-y-3">
      <div className="no-scrollbar overflow-x-auto">
        <Segmentado
          ariaLabel="Contenido de la TV"
          value={parte}
          onChange={setParte}
          opciones={[
            { value: 'meta', label: 'Meta del mes' },
            { value: 'anuncios', label: 'Anuncios' },
            { value: 'cinta', label: 'Cinta' },
            { value: 'actividades', label: 'Actividades' },
          ]}
        />
      </div>
      {parte === 'meta' && <MetaTv />}
      {parte === 'anuncios' && <AnunciosTv />}
      {parte === 'cinta' && <CintaTv />}
      {parte === 'actividades' && <ActividadesTv />}
    </div>
  );
}
