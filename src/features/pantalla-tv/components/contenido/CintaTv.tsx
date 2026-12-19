'use client';

// Cinta de avisos que corre al pie de la TV (simon_cinta).

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CustomSelect } from '@/components/ui/custom-select';
import { AvisoError, Etiqueta, Seccion, Vacio } from '@/components/panel';
import { TIPOS_CINTA, borrarCinta, cinta, guardarCinta, type CintaTv as Cinta, type TipoCinta } from '@/lib/datos/simon';
import { useLista } from './useLista';

const NOMBRE_TIPO: Record<TipoCinta, string> = {
  urgente: 'Urgente',
  alerta: 'Alerta',
  anuncio: 'Anuncio',
  por_mejorar: 'Por mejorar',
  logro: 'Logro',
};

export function CintaTv() {
  const { datos, error, ocupado, ejecutar } = useLista(cinta);
  const [tipo, setTipo] = useState<TipoCinta>('anuncio');
  const [texto, setTexto] = useState('');

  const agregar = async () => {
    if (await ejecutar(() => guardarCinta({ id: null, tipo, texto, activo: true }))) setTexto('');
  };

  return (
    <Seccion titulo="Cinta de avisos">
      <div className="flex flex-wrap items-end gap-2 border-b border-border p-3">
        <div className="w-40">
          <CustomSelect id="cinta_tipo" label="Tipo" value={tipo} onChange={(v) => setTipo(v as TipoCinta)} options={TIPOS_CINTA.map((t) => ({ value: t, label: NOMBRE_TIPO[t] }))} />
        </div>
        <Input
          aria-label="Texto de la cinta"
          value={texto}
          maxLength={200}
          placeholder="Texto que corre al pie de la TV"
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void agregar();
            }
          }}
          className="min-h-11 min-w-0 flex-1 sm:min-h-9"
        />
        <Button type="button" className="min-h-11 sm:min-h-9" disabled={ocupado || !texto.trim()} onClick={() => void agregar()}>
          <Plus className="size-4" /> Agregar
        </Button>
      </div>
      <AvisoError texto={error} />
      {!datos ? (
        !error && <Vacio>Cargando…</Vacio>
      ) : datos.length === 0 ? (
        <Vacio>La cinta está vacía.</Vacio>
      ) : (
        <ul className="divide-y divide-border">
          {datos.map((c: Cinta) => (
            <li key={c.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
              <Etiqueta>{NOMBRE_TIPO[c.tipo]}</Etiqueta>
              <span className={`min-w-0 flex-1 ${c.activo ? '' : 'text-muted-foreground line-through'}`}>{c.texto}</span>
              <label className="flex min-h-11 items-center gap-1.5 text-xs sm:min-h-0">
                <input type="checkbox" className="size-4" checked={c.activo} disabled={ocupado} onChange={(e) => void ejecutar(() => guardarCinta({ ...c, activo: e.target.checked }))} />
                Visible
              </label>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-11 text-muted-foreground hover:text-destructive sm:size-8"
                aria-label="Borrar aviso de la cinta"
                disabled={ocupado}
                onClick={() => c.id && window.confirm('¿Borrar este aviso de la cinta?') && void ejecutar(() => borrarCinta(c.id as string))}
              >
                <Trash2 className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Seccion>
  );
}
