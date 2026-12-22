'use client';

import { useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { cambiar_estado_caso, type CasoLista, type EstadoDelCaso } from '@/lib/datos/actions';
import { Button, Modal } from '@/components/ui';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useToast } from '@/contexts/ToastContext';
import { cn } from '@/lib/utils';
import { ESTADOS_DEL_CASO, EstadoDelCasoBadge, etiquetaDelCaso, tonoDelCaso } from './EstadoCaso';
import { FormPonerEnEspera, FormRegistrarPosventa } from './detalle/FormulariosEstado';

type CasoSelector = Pick<CasoLista, 'id' | 'numero' | 'estado' | 'estado_caso'>;
type Ventana = 'espera' | 'posventa' | 'falta_posventa' | 'otra_visita';

const AVISOS: Partial<Record<Ventana, { titulo: string; texto: string }>> = {
  falta_posventa: {
    titulo: 'Todavía no se puede cerrar',
    texto: 'El caso se cierra al registrar la posventa, y la posventa se registra cuando el técnico ya cerró su reporte como atendido.',
  },
  otra_visita: {
    titulo: 'Programar otra visita',
    texto: 'El técnico ya terminó este caso. Si lo pasas a Abierto por programar, sale de Posventa y necesitará otra visita.',
  },
};

/**
 * RPT-S7-T01: la coordinadora cambia el estado del caso, desde la lista o el
 * detalle. En espera pide el motivo; Cerrado pasa por la posventa. Los demás
 * roles, y los casos cerrados o anulados, solo ven el estado.
 */
export function SelectorEstadoCaso({
  caso,
  puedeCambiar,
  onCambiado,
}: {
  caso: CasoSelector;
  puedeCambiar: boolean;
  onCambiado: () => void;
}) {
  const toast = useToast();
  const [ventana, setVentana] = useState<Ventana | null>(null);
  const [guardando, setGuardando] = useState(false);

  if (!puedeCambiar || caso.estado === 'cerrado' || caso.estado === 'anulado') return <EstadoDelCasoBadge caso={caso} />;

  function terminado() {
    setVentana(null);
    toast.success(`Caso ${caso.numero}: cambio guardado`);
    onCambiado();
  }

  async function guardar(estado: EstadoDelCaso) {
    setGuardando(true);
    const resultado = await cambiar_estado_caso(caso.id, estado);
    setGuardando(false);
    if (resultado.ok) terminado();
    else {
      setVentana(null);
      toast.error(resultado.error || 'No se pudo cambiar el estado.');
    }
  }

  function elegir(estado: EstadoDelCaso) {
    if (estado === 'en_espera') setVentana('espera');
    else if (estado === caso.estado_caso) return;
    else if (estado === 'cerrado') setVentana(caso.estado === 'atendido' ? 'posventa' : 'falta_posventa');
    else if (estado === 'por_programar' && caso.estado === 'atendido') setVentana('otra_visita');
    else void guardar(estado);
  }

  const aviso = ventana ? AVISOS[ventana] : undefined;
  const cerrar = () => setVentana(null);

  return (
    // La fila y la tarjeta abren el caso al hacer clic: aquí no debe pasar.
    <span className="inline-flex" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            disabled={guardando}
            aria-label={`Cambiar el estado del caso ${caso.numero}: ${etiquetaDelCaso(caso.estado_caso)}`}
            className={cn(
              'inline-flex h-11 items-center gap-1.5 rounded-full px-3 text-xs font-semibold whitespace-nowrap outline-none md:h-7 md:px-2.5',
              'hover:ring-2 hover:ring-current/30 focus-visible:ring-3 focus-visible:ring-ring/40 disabled:opacity-60',
              tonoDelCaso(caso),
            )}
          >
            <span aria-hidden className="size-1.5 rounded-full bg-current" />
            {guardando ? 'Guardando...' : etiquetaDelCaso(caso.estado_caso)}
            <ChevronDown aria-hidden className="size-3.5" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          {ESTADOS_DEL_CASO.map((estado) => (
            <DropdownMenuItem key={estado} onSelect={() => elegir(estado)} className="min-h-11 justify-between md:min-h-9">
              {estado === 'en_espera' && caso.estado_caso === 'en_espera' ? 'Cambiar motivo de espera' : etiquetaDelCaso(estado)}
              {estado === caso.estado_caso ? <Check className="size-4" /> : null}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <Modal abierto={ventana !== null} onCerrar={cerrar} titulo={aviso?.titulo ?? `Caso ${caso.numero}`} descripcion={aviso?.texto}>
        {ventana === 'espera' ? <FormPonerEnEspera caso={caso} onEjecutar={terminado} onCerrar={cerrar} /> : null}
        {ventana === 'posventa' ? <FormRegistrarPosventa caso={caso} onEjecutar={terminado} onCerrar={cerrar} /> : null}
        {aviso ? (
          <div className="flex gap-3">
            {ventana === 'otra_visita' ? (
              <Button disabled={guardando} onClick={() => void guardar('por_programar')} className="min-h-10">
                Pasar a por programar
              </Button>
            ) : null}
            <Button variant="outline" onClick={cerrar} className="min-h-10">
              {ventana === 'otra_visita' ? 'Cancelar' : 'Entendido'}
            </Button>
          </div>
        ) : null}
      </Modal>
    </span>
  );
}
