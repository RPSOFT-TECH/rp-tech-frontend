'use client';

// RPT-S4-T13 y T14: glosario del dictado. Aprende solo: cuando una corrección
// de los técnicos se repite en 3 dictados o la hacen 2 técnicos, la palabra
// dictada pasa a ser variante (y si el término no existía, se crea). Aquí el
// Gerente revisa lo aprendido, aprueba antes lo que aún no llega al umbral y
// descarta lo que no sirve (lo descartado no se vuelve a aprender).

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Check, Plus, Save, X } from 'lucide-react';
import { Button } from '@/components/ui';
import {
  aprobarCorreccion,
  CATEGORIAS_GLOSARIO,
  correccionesFrecuentes,
  guardarTermino,
  listarGlosario,
  rechazarCorreccion,
  variantesDesdeTexto,
  type CategoriaGlosario,
  type CorreccionFrecuente,
  type TerminoGlosario,
} from '@/lib/datos/catalogos-s4';
import { claseCampo } from '../comun/clases';

const NOMBRE_CATEGORIA: Record<CategoriaGlosario, string> = {
  repuesto: 'Repuesto',
  parte: 'Parte',
  cabezal: 'Cabezal',
  software: 'Software',
  falla: 'Falla',
  accion: 'Acción',
  otro: 'Sin clasificar',
};

// dd/mm en hora de Lima (el navegador a veces ignora '2-digit' en es-PE).
const fechaCorta = (iso: string) => {
  const [anio, mes, dia] = new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/Lima' }).split('-');
  return anio ? `${dia}/${mes}` : '';
};

function SelectorCategoria({ valor, onCambio, etiqueta }: { valor: CategoriaGlosario; onCambio: (c: CategoriaGlosario) => void; etiqueta: string }) {
  return (
    <select aria-label={etiqueta} className={claseCampo} value={valor} onChange={(e) => onCambio(e.target.value as CategoriaGlosario)}>
      {CATEGORIAS_GLOSARIO.map((c) => (
        <option key={c} value={c}>{NOMBRE_CATEGORIA[c]}</option>
      ))}
    </select>
  );
}

export function GlosarioAdmin() {
  const [terminos, setTerminos] = useState<(TerminoGlosario & { texto: string })[]>([]);
  const [correcciones, setCorrecciones] = useState<(CorreccionFrecuente & { categoria: CategoriaGlosario })[]>([]);
  const [nuevo, setNuevo] = useState({ termino: '', texto: '', categoria: 'repuesto' as CategoriaGlosario });
  const [marca, setMarca] = useState(0);

  useEffect(() => {
    let vigente = true;
    Promise.all([listarGlosario(), correccionesFrecuentes()]).then(([t, c]) => {
      if (!vigente) return;
      setTerminos(t.map((x) => ({ ...x, texto: x.variantes.join(', ') })));
      setCorrecciones(c.map((x) => ({ ...x, categoria: 'repuesto' as CategoriaGlosario })));
    });
    return () => {
      vigente = false;
    };
  }, [marca]);

  const ejecutar = async (accion: Promise<{ ok: boolean; error?: string }>, exito: string) => {
    const r = await accion;
    if (!r.ok) {
      toast.error(r.error ?? 'No se pudo guardar.');
      return false;
    }
    toast.success(exito);
    setMarca((v) => v + 1);
    return true;
  };

  return (
    <section className="space-y-5 rounded-xl border border-border bg-card p-4">
      <div>
        <h3 className="text-base font-semibold text-foreground">Glosario del dictado</h3>
        <p className="text-sm text-muted-foreground">
          Términos técnicos y cómo se oyen o se escriben mal; el dictado los corrige solos. Aprende solo: cuando una corrección de
          los técnicos se repite 3 veces o la hacen 2 técnicos, se agrega aquí. Las variantes van separadas por coma.
        </p>
      </div>

      {correcciones.length > 0 && (
        <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950/30">
          <p className="text-sm font-semibold text-foreground">Correcciones de los técnicos por revisar</p>
          <p className="text-xs text-muted-foreground">
            Aún no se repiten lo suficiente para aprenderse solas, o la misma palabra se corrigió de formas distintas. Puedes aprobarlas ya o descartarlas.
          </p>
          {correcciones.map((c, i) => (
            <div key={`${c.dictado}-${c.corregido}`} className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_9rem_auto_auto] sm:items-center">
              <p className="col-span-2 text-sm text-foreground sm:col-span-1">
                «{c.dictado}» → <strong>{c.corregido}</strong> <span className="text-muted-foreground">({c.veces} {c.veces === 1 ? 'vez' : 'veces'})</span>
              </p>
              <SelectorCategoria
                valor={c.categoria}
                etiqueta={`Categoría de ${c.corregido}`}
                onCambio={(categoria) => setCorrecciones((l) => l.map((x, j) => (j === i ? { ...x, categoria } : x)))}
              />
              <Button type="button" onClick={() => void ejecutar(aprobarCorreccion(c, c.categoria), 'Agregada al glosario')} className="min-h-11 gap-1.5">
                <Check className="size-4" />
                Aprobar
              </Button>
              <Button type="button" variant="outline" onClick={() => void ejecutar(rechazarCorreccion(c), 'Corrección descartada')} className="min-h-11 gap-1.5">
                <X className="size-4" />
                Descartar
              </Button>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2">
        {terminos.map((t, i) => (
          <div key={t.id} className="grid grid-cols-2 gap-2 border-b border-border pb-2 sm:grid-cols-[10rem_1fr_9rem_auto] sm:items-center">
            <p className="col-span-2 text-sm font-semibold text-foreground sm:col-span-1">
              {t.termino}
              {t.aprendido_en && (
                <span
                  title="Lo aprendió solo de las correcciones de los técnicos"
                  className="ml-1.5 inline-flex h-5 items-center rounded-full bg-estado-prog px-2 align-middle text-[11px] font-semibold text-estado-prog-fg"
                >
                  Aprendido {fechaCorta(t.aprendido_en)}
                </span>
              )}
            </p>
            <input
              aria-label={`Variantes de ${t.termino}`}
              className={`${claseCampo} col-span-2 sm:col-span-1`}
              value={t.texto}
              onChange={(e) => setTerminos((l) => l.map((x, j) => (j === i ? { ...x, texto: e.target.value } : x)))}
            />
            <SelectorCategoria
              valor={t.categoria}
              etiqueta={`Categoría de ${t.termino}`}
              onCambio={(categoria) => setTerminos((l) => l.map((x, j) => (j === i ? { ...x, categoria } : x)))}
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => void ejecutar(guardarTermino({ ...t, variantes: variantesDesdeTexto(t.texto) }), 'Término guardado')}
              className="min-h-11 gap-1.5"
            >
              <Save className="size-4" />
              Guardar
            </Button>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[10rem_1fr_9rem_auto] sm:items-center">
        <input aria-label="Término nuevo" placeholder="Término" className={`${claseCampo} col-span-2 sm:col-span-1`} value={nuevo.termino} onChange={(e) => setNuevo({ ...nuevo, termino: e.target.value })} />
        <input aria-label="Variantes del término nuevo" placeholder="Variantes, separadas por coma" className={`${claseCampo} col-span-2 sm:col-span-1`} value={nuevo.texto} onChange={(e) => setNuevo({ ...nuevo, texto: e.target.value })} />
        <SelectorCategoria valor={nuevo.categoria} etiqueta="Categoría del término nuevo" onCambio={(categoria) => setNuevo({ ...nuevo, categoria })} />
        <Button
          type="button"
          disabled={!nuevo.termino.trim()}
          onClick={async () => {
            if (await ejecutar(guardarTermino({ termino: nuevo.termino, variantes: variantesDesdeTexto(nuevo.texto), categoria: nuevo.categoria }), 'Término agregado')) {
              setNuevo({ termino: '', texto: '', categoria: 'repuesto' });
            }
          }}
          className="min-h-11 gap-1.5"
        >
          <Plus className="size-4" />
          Agregar
        </Button>
      </div>
    </section>
  );
}
