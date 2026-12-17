import { z } from 'zod';

export const nuevoCasoSchema = z.object({
  // Pueden quedar vacíos: el formulario los inicia en ''. (Con zod 4, .default() haría
  // distinta la entrada de la salida y react-hook-form no acepta el resolver.)
  canal_id: z.string(),
  cliente_id: z.string().min(1, 'Elige una empresa'),
  sede_id: z.string().min(1, 'Elige una dirección'),
  contacto_id: z.string().min(1, 'Elige un contacto'),
  telefono: z.string().min(6, 'Ingresa un teléfono'),
  equipo_id: z.string().min(1, 'Elige un equipo'),
  tipo_servicio_id: z.string().min(1, 'Elige el tipo de servicio'),
  modalidad_id: z.string(),
  modo_sugerido_id: z.string().optional(),
  modo_servicio_id: z.string().min(1, 'Elige el modo de servicio'),
  motivo_cambio_modo: z.string().optional(),
  prioridad: z.enum(['critica', 'alta', 'media', 'programada']),
  incidencia: z.string().refine((val) => val.trim().length >= 5, {
    message: 'Describe la incidencia',
  }),
}).superRefine((v, ctx) => {
  // RPT-S6-T01: la base exige el motivo cuando el modo no es el sugerido.
  if (v.modo_sugerido_id && v.modo_servicio_id && v.modo_servicio_id !== v.modo_sugerido_id
      && !(v.motivo_cambio_modo ?? '').trim()) {
    ctx.addIssue({ code: 'custom', path: ['motivo_cambio_modo'], message: 'Explica por qué cambias el modo' });
  }
});

/** Nombre de cada campo en el aviso "Faltan N datos" (RPT-S6-T02), en el orden del formulario. */
export const nombresCampoCaso: Partial<Record<keyof NuevoCasoFormValues, string>> = {
  cliente_id: 'Empresa',
  contacto_id: 'Contacto',
  sede_id: 'Dirección',
  telefono: 'Teléfono',
  equipo_id: 'Equipo',
  tipo_servicio_id: 'Tipo de servicio',
  incidencia: 'Incidencia',
  modo_servicio_id: 'Modo de servicio',
  motivo_cambio_modo: 'Motivo del cambio',
};

export type NuevoCasoFormValues = z.infer<typeof nuevoCasoSchema>;
