'use client';

// Cinta de avisos que corre al pie de la TV (simon_cinta).

import { useState } from 'react';
import { Eye, EyeOff, Plus, Rss, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CustomSelect } from '@/components/ui/custom-select';
import { AvisoError, BotonIcono, Chip, Esqueleto, EstadoVacio, Panel, type Tono } from '@/components/panel';
import { ConfirmarBorrado } from '@/components/panel/ConfirmarBorrado';
import { TIPOS_CINTA, borrarCinta, cinta, guardarCinta, type CintaTv as Cinta, type TipoCinta } from '@/lib/datos/simon';
import { useLista } from './useLista';

const TIPO: Record<TipoCinta, { texto: string; tono: Tono }> = {
  urgente: { texto: 'Urgente', tono: 'peligro' },
  alerta: { texto: 'Alerta', tono: 'alerta' },
  anuncio: { texto: 'Anuncio', tono: 'info' },
  por_mejorar: { texto: 'Por mejorar', tono: 'neutro' },
  logro: { texto: 'Logro', tono: 'exito' },
};

export function CintaTv() {
  const { datos, error, ocupado, ejecutar, recargar } = useLista(cinta);
  const [tipo, setTipo] = useState<TipoCinta>('anuncio');
  const [texto, setTexto] = useState('');
  const [borrando, setBorrando] = useState<Cinta | null>(null);

  const agregar = async () => {
    if (await ejecutar(() => guardarCinta({ id: null, tipo, texto, activo: true }))) setTexto('');
  };

  return (
    <Panel titulo="Cinta de avisos" icono={<Rss />} descripcion="Textos cortos que corren al pie de la TV, en este orden." sinRelleno>
      <div className="flex flex-wrap items-end gap-2 border-b border-border bg-muted/30 px-4 py-3">
        <div className="w-36">
          <CustomSelect
            id="cinta_tipo"
            value={tipo}
            onChange={(v) => setTipo(v as TipoCinta)}
            options={TIPOS_CINTA.map((t) => ({
              value: t,
              label: TIPO[t].texto,
            }))}
          />
        </div>
        <Input
          aria-label="Texto de la cinta"
          value={texto}
          maxLength={200}
          placeholder="Escribe el aviso y presiona Enter"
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
      {!borrando && <AvisoError texto={error} />}
      {!datos ? (
        !error && <Esqueleto filas={2} />
      ) : datos.length === 0 ? (
        <EstadoVacio icono={<Rss />} titulo="La cinta está vacía" descripcion="Agrega un aviso arriba: sale al pie de todas las vistas." />
      ) : (
        <ul>
          {datos.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-2.5 text-sm last:border-b-0 hover:bg-muted/30">
              <Chip tono={TIPO[c.tipo].tono}>{TIPO[c.tipo].texto}</Chip>
              <span className={`min-w-0 flex-1 ${c.activo ? '' : 'text-muted-foreground line-through'}`}>{c.texto}</span>
              {!c.activo && <Chip>Oculto</Chip>}
              <div className="flex gap-1.5">
                <BotonIcono
                  etiqueta={c.activo ? 'Ocultar de la cinta' : 'Mostrar en la cinta'}
                  disabled={ocupado}
                  onClick={() => void ejecutar(() => guardarCinta({ ...c, activo: !c.activo }))}
                >
                  {c.activo ? <EyeOff /> : <Eye />}
                </BotonIcono>
                <BotonIcono etiqueta="Borrar aviso" peligro onClick={() => setBorrando(c)}>
                  <Trash2 />
                </BotonIcono>
              </div>
            </li>
          ))}
        </ul>
      )}
      {borrando?.id && (
        <ConfirmarBorrado
          objeto="el aviso de la cinta"
          nombre={borrando.texto}
          onBorrar={() => borrarCinta(borrando.id as string)}
          onCerrar={() => setBorrando(null)}
          onBorrado={async () => {
            setBorrando(null);
            await recargar();
          }}
        />
      )}
    </Panel>
  );
}
