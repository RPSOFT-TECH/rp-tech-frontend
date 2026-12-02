'use client';

// Abre el PDF oficial de una visita cerrada: el mismo que recibe el cliente.
// Si aún no se generó, lo genera (sin enviarlo a nadie) y lo abre.
// Permisos: los decide la función reporte-pdf (técnico de la visita,
// Coordinador o Gerente); si no hay permiso, se muestra su mensaje.

import { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { enlace_pdf, reportePdf } from '@/lib/datos/actions';
import { Button } from '@/components/ui';

export function BotonPdfVisita({ reporteId, pdf }: { reporteId: string; pdf: string | null }) {
  const [abriendo, setAbriendo] = useState(false);

  const abrir = async () => {
    // La pestaña se abre al hacer clic; si se abriera después de esperar, el navegador la bloquearía.
    const ventana = window.open('', '_blank');
    setAbriendo(true);
    try {
      let url = pdf ? await enlace_pdf(pdf) : null;
      if (!url) {
        const generado = await reportePdf({ reporte_id: reporteId, enviar: false });
        if (!generado.ok) {
          ventana?.close();
          toast.error(generado.error);
          return;
        }
        url = generado.datos.url;
      }
      if (url && ventana) {
        ventana.opener = null;
        ventana.location.href = url;
      } else {
        ventana?.close();
        toast.error('No se pudo abrir el PDF. Intenta de nuevo en unos segundos.');
      }
    } finally {
      setAbriendo(false);
    }
  };

  return (
    <Button onClick={() => void abrir()} disabled={abriendo} variant="outline" className="h-8 gap-1.5 px-3 shadow-xs">
      {abriendo ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
      PDF
    </Button>
  );
}
