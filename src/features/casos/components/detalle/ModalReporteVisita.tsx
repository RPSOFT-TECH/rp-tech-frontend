'use client';

import type { CasoDetalle } from '@/lib/datos/actions';
import { Button, Modal, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui';
import { fechaHoraLima, horaLima, visitaDeClave } from './formato';
import { BotonPdfVisita } from './BotonPdfVisita';

// Reporte de la visita con el mismo formato de "Nuevo caso", lleno con los
// datos del caso y lo que hizo el técnico. Solo para ver; el documento
// oficial es el PDF.
function Campo({ etiqueta, children, className, alto }: { etiqueta: string; children: React.ReactNode; className?: string; alto?: boolean }) {
  return (
    <div className={`space-y-1.5 ${className ?? ''}`}>
      <span className="text-sm font-medium text-foreground">{etiqueta}</span>
      <div
        className={`rounded-lg border border-input bg-muted/40 px-3 text-sm text-foreground ${alto ? 'min-h-16 whitespace-pre-line py-2' : 'flex min-h-10 items-center py-1.5'}`}
      >
        {children === null || children === undefined || children === '' ? <span className="text-muted-foreground">—</span> : children}
      </div>
    </div>
  );
}

const RESULTADO: Record<string, string> = { resuelto: 'Resuelto', parcial: 'Parcial', pendiente: 'Quedó pendiente' };

export function ModalReporteVisita({
  caso,
  accion,
  onCerrar,
}: {
  caso: CasoDetalle;
  accion: string | null;
  onCerrar: () => void;
}) {
  const abierto = !!accion?.startsWith('ver-');
  const visita = abierto && accion ? visitaDeClave(accion, caso.visitas) : null;

  return (
    <Modal abierto={abierto && !!visita} onCerrar={onCerrar} titulo={visita ? `Reporte de la visita ${visita.numero_visita}` : 'Reporte'} tamano="xl">
      {visita ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <Campo etiqueta="N° de Caso" className="md:col-span-4"><span className="font-mono">{caso.numero}</span></Campo>
          <Campo etiqueta="Fecha y Hora" className="md:col-span-4">{fechaHoraLima(caso.creado_en)}</Campo>
          <Campo etiqueta="N° de Reporte" className="md:col-span-4"><span className="font-mono">{visita.numero}</span></Campo>

          <Campo etiqueta="Empresa" className="md:col-span-8">{caso.cliente_razon_social}</Campo>
          <Campo etiqueta="Contacto" className="md:col-span-4">{caso.contacto_nombre}</Campo>
          <Campo etiqueta="Dirección" className="md:col-span-8">{caso.sede_direccion}</Campo>
          <Campo etiqueta="Teléfono" className="md:col-span-4">{caso.contacto_telefono ?? caso.cliente_telefono}</Campo>

          <hr className="my-1 border-border md:col-span-12" />
          <Campo etiqueta="Equipo" className="md:col-span-5">{`${caso.equipo_serie} · ${caso.equipo_linea} ${caso.equipo_modelo}`}</Campo>
          <Campo etiqueta="Cabezales" className="md:col-span-3">{caso.equipo_cabezal_cantidad ? `${caso.equipo_cabezal_cantidad} × ${caso.equipo_cabezal}` : caso.equipo_cabezal}</Campo>
          <Campo etiqueta="Tipo de Servicio" className="md:col-span-4">{caso.tipo_servicio_nombre}</Campo>

          <hr className="my-1 border-border md:col-span-12" />
          <Campo etiqueta="Incidencia" alto className="md:col-span-8">{caso.incidencia}</Campo>
          <Campo etiqueta="Modo de servicio" className="md:col-span-4">{caso.modo_servicio_nombre}</Campo>
          {visita.numero_visita > 1 && <Campo etiqueta="Motivo de esta visita" alto className="md:col-span-12">{visita.motivo ?? caso.incidencia}</Campo>}

          <hr className="my-1 border-border md:col-span-12" />
          <Campo etiqueta="Técnico" className="md:col-span-4">
            {visita.tecnico_nombre}
            {visita.tecnico_adjunto_nombre ? ` + ${visita.tecnico_adjunto_nombre}` : ''}
          </Campo>
          <Campo etiqueta="Fecha" className="md:col-span-3">{visita.fecha_programada?.split('-').reverse().join('/')}</Campo>
          <Campo etiqueta="Hora" className="md:col-span-2">{visita.hora_programada?.slice(0, 5)}</Campo>
          <Campo etiqueta="# Reporte físico" className="md:col-span-3">{visita.numero_fisico}</Campo>

          <Campo etiqueta="Desarrollo del servicio" alto className="md:col-span-12">{visita.procedimiento}</Campo>
          <Campo etiqueta="Conclusión" alto className="md:col-span-6">{visita.conclusion}</Campo>
          <Campo etiqueta="Recomendaciones" alto className="md:col-span-6">{visita.recomendaciones}</Campo>

          <Campo etiqueta="Adjunto" className="md:col-span-12">
            {visita.adjuntos.length ? visita.adjuntos.map((a) => a.nombre_archivo).join(' · ') : null}
          </Campo>

          <Campo etiqueta="H. Ingreso" className="md:col-span-3">{horaLima(visita.hora_llegada)}</Campo>
          <Campo etiqueta="H. Salida" className="md:col-span-3">{horaLima(visita.hora_salida)}</Campo>
          <Campo etiqueta="N° Horas" className="md:col-span-2">{visita.horas ?? null}</Campo>
          <Campo etiqueta="Estado" className="md:col-span-4">
            {visita.cerrado ? RESULTADO[visita.resultado ?? ''] ?? 'Cerrado' : visita.hora_llegada ? 'Atendiendo' : 'Programado'}
            {visita.requerimiento ? `: se requiere ${visita.requerimiento}` : ''}
          </Campo>

          {visita.repuestos.length > 0 && (
            <div className="space-y-1.5 md:col-span-12">
              <span className="text-sm font-medium text-foreground">Repuestos</span>
              <Table className="w-full border-collapse text-left">
                <TableHeader>
                  <TableRow className="border-b border-border bg-muted text-xs font-semibold text-muted-foreground">
                    <TableHead className="p-2">Código</TableHead>
                    <TableHead className="p-2">Descripción</TableHead>
                    <TableHead className="p-2">Cantidad</TableHead>
                    <TableHead className="p-2">Tipo</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-border text-sm">
                  {visita.repuestos.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="p-2 font-mono">{r.codigo}</TableCell>
                      <TableCell className="p-2">{r.descripcion}</TableCell>
                      <TableCell className="p-2">{r.cantidad}</TableCell>
                      <TableCell className="p-2">{r.tipo}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-border pt-4 md:col-span-12">
            {visita.cerrado && <BotonPdfVisita reporteId={visita.id} pdf={visita.pdf} />}
            <Button type="button" onClick={onCerrar}>Cerrar</Button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
