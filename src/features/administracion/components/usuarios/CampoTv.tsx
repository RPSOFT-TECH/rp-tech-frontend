'use client';

// TV de SIMON del usuario con rol Pantalla: una de las que existen o una
// nueva (TV-SALA-02…), que se crea al guardar.

import { useEffect, useState } from 'react';
import { codigoTv, tvs_simon } from '@/lib/datos/actions';
import { CustomSelect } from '@/components/ui';
import { claseCampo } from '../comun/clases';

const NUEVA = '__nueva';

export function CampoTv({ value, onChange }: { value: string; onChange: (valor: string) => void }) {
  const [existentes, setExistentes] = useState<string[]>([]);
  const [nueva, setNueva] = useState(false);

  useEffect(() => {
    let vigente = true;
    tvs_simon().then((codigos) => {
      if (!vigente) return;
      setExistentes(codigos);
      // Sin TV todavía, se escribe directamente la primera.
      if (codigos.length === 0) setNueva(true);
      else if (value && !codigos.includes(value)) setNueva(true);
    });
    return () => {
      vigente = false;
    };
    // Solo al montar: después manda lo que elija la persona.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const opciones = [
    ...existentes.map((codigo) => ({ value: codigo, label: codigo })),
    { value: NUEVA, label: '+ Nueva TV…' },
  ];

  return (
    <div className="space-y-1 text-sm">
      <span className="font-medium text-foreground">TV de SIMON</span>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <CustomSelect
          value={nueva ? NUEVA : value}
          placeholder="Elige una TV"
          options={opciones}
          onChange={(elegido) => {
            if (elegido === NUEVA) {
              setNueva(true);
              onChange('');
            } else {
              setNueva(false);
              onChange(elegido);
            }
          }}
        />
        {nueva ? (
          <input
            aria-label="Código de la TV nueva"
            value={value}
            placeholder="TV-SALA-02"
            autoFocus
            onChange={(e) => onChange(codigoTv(e.target.value))}
            className={claseCampo}
          />
        ) : null}
      </div>
      {nueva && value ? <p className="text-xs text-muted-foreground">Se creará {value} con sus vistas.</p> : null}
    </div>
  );
}
