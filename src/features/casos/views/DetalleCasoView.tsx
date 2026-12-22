'use client';

import { Suspense, useCallback, useEffect, useState, useTransition } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  cambiar_prioridad,
  dentro_plazo_misma_falla,
  fue_tecnico_del_caso,
  obtener_caso_detalle,
  obtenerUsuarioActual,
  type CasoDetalle,
} from '@/lib/datos/actions';
import { ClipboardList } from 'lucide-react';
import { useRegistrarTitulo } from '@/components/layout/header/PageTitleContext';
import { AccionesDetalle, FormulariosAccion } from '../components/detalle/AccionesDetalle';
import { EncabezadoDetalle, MensajesDetalle } from '../components/detalle/EncabezadoDetalle';
import { FichaDetalle, IncidenciaDetalle } from '../components/detalle/FichaDetalle';
import { leerPerfilId, puedeCoordinador, puedeGerente } from '../components/detalle/formato';
import { ModalReporteVisita } from '../components/detalle/ModalReporteVisita';
import { HistorialDetalle, VisitasDetalle } from '../components/detalle/VisitasDetalle';

function DetalleCasoContenido() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const id = params.id as string;
  const [, startTransition] = useTransition();

  const [caso, setCaso] = useState<CasoDetalle | null>(null);
  const [loading, setLoading] = useState(true);
  const [accionAbierta, setAccionAbierta] = useState<string | null>(null);
  const [pestana, setPestana] = useState('resumen');
  const [accionMensaje, setAccionMensaje] = useState<string | null>(null);
  const [plazoPorCaso, setPlazoPorCaso] = useState<{ id: string; vigente: boolean } | null>(null);
  const [esTecnicoDelCasoValor, setEsTecnicoDelCasoValor] = useState<boolean | null>(null);
  useRegistrarTitulo(
    caso ? `Caso ${caso.numero}` : 'Detalle de caso',
    'Información y estado del servicio',
    ClipboardList,
  );

  // Cambia tras cada acción para volver a leer el caso (router.refresh no
  // vuelve a pedir los datos que se leen aquí en el navegador).
  const [recarga, setRecarga] = useState(0);

  useEffect(() => {
    let activo = true;
    const cargar = async () => {
      // Solo la primera carga muestra "Cargando"; al recargar se queda lo anterior.
      if (recarga === 0) setLoading(true);
      const sesion = obtenerUsuarioActual();
      if (!sesion?.rolesVigentes) {
        setLoading(false);
        return;
      }
      const datos = await obtener_caso_detalle(id);
      if (!activo) return;
      setCaso(datos ?? null);
      setLoading(false);
    };
    cargar();
    return () => {
      activo = false;
    };
  }, [id, recarga]);

  const ejecutarAccion = useCallback(
    async (fn: () => Promise<{ ok: boolean; error?: string }>) => {
      setAccionMensaje(null);
      const resultado = await fn();
      if (resultado.ok) {
        setAccionMensaje('Acción realizada correctamente.');
        setAccionAbierta(null);
        setRecarga((valor) => valor + 1);
        startTransition(() => router.refresh());
      } else {
        setAccionMensaje(resultado.error || 'Error al ejecutar la acción.');
      }
    },
    [router, startTransition],
  );

  useEffect(() => {
    if (caso?.estado !== 'cerrado' || !caso.id) return;
    const idCaso = caso.id;
    dentro_plazo_misma_falla(idCaso).then((vigente) => setPlazoPorCaso({ id: idCaso, vigente }));
  }, [caso?.estado, caso?.id]);

  useEffect(() => {
    fue_tecnico_del_caso(caso?.id ?? '', leerPerfilId()).then((valorTecnico) => setEsTecnicoDelCasoValor(valorTecnico));
  }, [caso?.id]);

  if (loading) {
    return <div className="text-center py-12 text-muted-foreground">Cargando detalle del caso...</div>;
  }

  if (!caso) {
    return (
      <div className="p-8 max-w-4xl mx-auto text-center">
        <h1 className="text-xl font-bold text-destructive mb-4">Caso no encontrado</h1>
        <Link href={`/casos?${searchParams.toString()}`} className="text-primary hover:underline">
          Volver a la lista de casos
        </Link>
      </div>
    );
  }

  const sesion = (() => {
    const memoria = (globalThis as { localStorage?: Storage }).localStorage;
    if (!memoria) return null;
    const raw = memoria.getItem('rptech_session_user');
    if (!raw) return null;
    try {
      return JSON.parse(raw) as { usuario: { id: string }; rolesVigentes: string[] };
    } catch {
      return null;
    }
  })();

  const roles = sesion?.rolesVigentes ?? [];
  const puedeProgramar = puedeCoordinador(roles);
  const puedePosventa = puedeGerente(roles) || puedeCoordinador(roles);
  const puedeAnular = puedeGerente(roles) || puedeCoordinador(roles);
  const puedeReabrir = puedeCoordinador(roles);
  // Coordinador, gerente o superadmin; nunca en un caso cerrado o anulado.
  const puedePrioridad =
    (puedeCoordinador(roles) || puedeGerente(roles)) && caso.estado !== 'cerrado' && caso.estado !== 'anulado';
  const esTecnicoDelCaso = esTecnicoDelCasoValor === true;
  const visitaAbierta = caso.visitas.some((visita) => !visita.cerrado && visita.hora_llegada === null);
  const ultimaVisita = caso.visitas.length > 0 ? caso.visitas[caso.visitas.length - 1] : null;
  const reporteAbierto = Boolean(ultimaVisita && !ultimaVisita.cerrado);
  const plazoVigente = caso.estado === 'cerrado' && plazoPorCaso?.id === caso.id ? plazoPorCaso.vigente : null;
  const contacto = caso.contacto_cargo ? `${caso.contacto_nombre} (${caso.contacto_cargo})` : caso.contacto_nombre;
  const consulta = searchParams.toString();

  return (
    <div className="w-full">
      <EncabezadoDetalle
        caso={caso}
        consulta={consulta}
        pestana={pestana}
        onPestana={setPestana}
        puedePrioridad={puedePrioridad}
        puedeCambiarEstado={puedeProgramar}
        onCambiado={() => setRecarga((valor) => valor + 1)}
        onPrioridad={(nueva) => void ejecutarAccion(() => cambiar_prioridad(caso.id, nueva))}
        acciones={
          <AccionesDetalle
            caso={caso}
            roles={roles}
            puedeProgramar={puedeProgramar}
            puedePosventa={puedePosventa}
            puedeReabrir={puedeReabrir}
            puedeAnular={puedeAnular}
            esTecnicoDelCaso={esTecnicoDelCaso}
            visitaAbierta={visitaAbierta}
            reporteAbierto={reporteAbierto}
            ultimaVisita={ultimaVisita}
            plazoVigente={plazoVigente}
            accionAbierta={accionAbierta}
            accionMensaje={accionMensaje}
            onAbrir={setAccionAbierta}
            onCerrarMensaje={() => setAccionMensaje(null)}
          />
        }
      />
      <div className="mx-auto w-full max-w-6xl">
        <MensajesDetalle
          caso={caso}
          visitaAbierta={visitaAbierta}
          ultimaVisita={ultimaVisita}
          esTecnicoDelCaso={esTecnicoDelCaso}
          accionMensaje={accionMensaje}
        />
        {pestana === 'resumen' && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_22rem]">
            <div className="flex min-w-0 flex-col gap-4">
              <IncidenciaDetalle caso={caso} />
              <VisitasDetalle caso={caso} onAbrir={setAccionAbierta} />
            </div>
            <FichaDetalle caso={caso} contacto={contacto} />
          </div>
        )}
        {pestana === 'visitas' && <VisitasDetalle caso={caso} onAbrir={setAccionAbierta} />}
        {pestana === 'historial' && <HistorialDetalle caso={caso} />}
      </div>
      <ModalReporteVisita caso={caso} accion={accionAbierta} onCerrar={() => setAccionAbierta(null)} />
      <FormulariosAccion
        accion={accionAbierta}
        caso={caso}
        onEjecutar={ejecutarAccion}
        onCerrar={() => setAccionAbierta(null)}
      />
    </div>
  );
}

export function DetalleCasoView() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-muted-foreground">Cargando...</div>}>
      <DetalleCasoContenido />
    </Suspense>
  );
}
