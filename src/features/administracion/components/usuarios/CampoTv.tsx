'use client';

// TV de SIMON del usuario con rol Pantalla. Se elige una existente o se
// escribe una nueva (TV-SALA-02…): al guardar, si no existe, se crea.

import { useEffect, useId, useState } from 'react';
import { codigoTv, tvs_simon } from '@/lib/datos/actions';
import { claseCampo } from '../comun/clases';

export function CampoTv({ value, onChange }: { value: string; onChange: (valor: string) => void }) {
  const id = useId();
  const [existentes, setExistentes] = useState<string[]>([]);

  useEffect(() => {
    let vigente = true;
    tvs_simon().then((codigos) => {
      if (vigente) setExistentes(codigos);
    });
    return () => {
      vigente = false;
    };
  }, []);

  const nueva = value.trim() !== '' && !existentes.includes(codigoTv(value));

  return (
    <label className="block space-y-1 text-sm" htmlFor={id}>
      <span className="font-medium text-foreground">TV de SIMON</span>
      <input
        id={id}
        list={`${id}-tvs`}
        value={value}
        placeholder={existentes[0] ?? 'TV-SALA-01'}
        onChange={(e) => onChange(e.target.value.toUpperCase().replace(/\s+/g, '-'))}
        className={claseCampo}
      />
      <datalist id={`${id}-tvs`}>
        {existentes.map((codigo) => (
          <option key={codigo} value={codigo} />
        ))}
      </datalist>
      <span className="block text-xs text-muted-foreground">
        {nueva
          ? `Se creará la TV ${codigoTv(value)} con sus vistas.`
          : 'Elige una TV o escribe una nueva (por ejemplo TV-SALA-02).'}
      </span>
    </label>
  );
}
