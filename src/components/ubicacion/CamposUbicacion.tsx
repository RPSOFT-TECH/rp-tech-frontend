'use client';

// Ciudad (de la lista, Lima por defecto) y distrito, que solo se pide en las
// ciudades que lo necesitan (Lima y Callao). RPT-S5-T07 y RPT-S6-T03: las
// 196 provincias del Perú con su departamento, con buscador.

import { useEffect, useState } from 'react';
import { ciudades as leerCiudades, type Ciudad } from '@/lib/datos/actions';
import { CustomSelect } from '@/components/ui/custom-select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function useCiudades(): Ciudad[] {
  const [lista, setLista] = useState<Ciudad[]>([]);
  useEffect(() => {
    let vigente = true;
    leerCiudades().then((filas) => {
      if (vigente) setLista(filas);
    });
    return () => {
      vigente = false;
    };
  }, []);
  return lista;
}

/** Texto corto de la ubicación, como ubicacion_sede() en la base. */
export function ubicacionTexto(ciudad: Ciudad | undefined, distrito: string | null | undefined): string {
  if (!ciudad) return distrito ?? '';
  return ciudad.pide_distrito ? distrito || ciudad.nombre : ciudad.nombre;
}

/** "Huancayo (Junín)"; sin el departamento cuando es el mismo nombre (Lima, Callao). */
export function etiquetaCiudad(c: Ciudad): string {
  return c.departamento && c.departamento !== c.nombre ? `${c.nombre} (${c.departamento})` : c.nombre;
}

export function CamposUbicacion({
  ciudades,
  ciudadId,
  distrito,
  onCiudad,
  onDistrito,
  idBase = 'sede',
}: {
  ciudades: Ciudad[];
  ciudadId: string;
  distrito: string;
  onCiudad: (id: string) => void;
  onDistrito: (valor: string) => void;
  idBase?: string;
}) {
  const elegida = ciudades.find((c) => c.id === ciudadId) ?? ciudades.find((c) => c.pide_distrito) ?? ciudades[0];
  const pideDistrito = elegida?.pide_distrito ?? true;

  // Sin ciudad elegida, queda la que pide distrito (Lima).
  useEffect(() => {
    if (!ciudadId && elegida) onCiudad(elegida.id);
  }, [ciudadId, elegida, onCiudad]);

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label htmlFor={`${idBase}_ciudad`}>Ciudad o provincia</Label>
        <CustomSelect
          id={`${idBase}_ciudad`}
          value={elegida?.id ?? ''}
          onChange={onCiudad}
          placeholder="Elige la ciudad"
          options={ciudades.map((c) => ({ value: c.id, label: etiquetaCiudad(c) }))}
        />
      </div>
      {pideDistrito ? (
        <div className="space-y-1.5">
          <Label htmlFor={`${idBase}_distrito`}>
            Distrito<span aria-hidden className="-ml-1.5 text-destructive">*</span>
          </Label>
          <Input
            id={`${idBase}_distrito`}
            value={distrito}
            required
            onChange={(e) => onDistrito(e.target.value)}
            className="min-h-11"
          />
        </div>
      ) : null}
    </div>
  );
}
