'use client';

// Dictado del procedimiento, la conclusión y las recomendaciones.
//
// RPT-S4-T12 a T14 (versión gratuita): reconoce la voz con el navegador o el
// teclado del celular, corrige el texto con el glosario técnico ("guaiper" ->
// "wiper") y lo muestra para revisarlo antes de insertarlo. Lo que el técnico
// cambia a mano se registra para que el Gerente lo apruebe como variante del
// glosario. Queda preparado para un proveedor de transcripción (Gemini) sin
// cambiar cómo se usa este botón.

import { useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui';
import { aplicarGlosario, extraerCorrecciones } from '@/lib/dictado/glosario';
import { cargarGlosario, registrarDictado } from '@/lib/datos/dictado';

interface BotonMicrofonoProps {
  onTexto: (dictado: string) => void;
  className?: string;
}

const PROVEEDOR = 'navegador';

export function BotonMicrofono({ onTexto, className }: BotonMicrofonoProps) {
  const [escuchando, setEscuchando] = useState(false);
  // Texto que propuso el dictado (ya corregido con el glosario) y el que se edita.
  const [propuesto, setPropuesto] = useState<string | null>(null);
  const [editado, setEditado] = useState('');

  const revisar = async (transcrito: string) => {
    const glosario = await cargarGlosario();
    const corregido = aplicarGlosario(transcrito, glosario);
    setPropuesto(corregido);
    setEditado(corregido);
  };

  const insertar = () => {
    const final = editado.trim();
    if (final) {
      onTexto(final);
      void registrarDictado(final, extraerCorrecciones(propuesto ?? '', final), PROVEEDOR);
    }
    setPropuesto(null);
  };

  const toggleGrabacion = () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert('Tu navegador o celular no soporta reconocimiento de voz nativo. Puedes usar el micrófono de tu teclado.');
      return;
    }

    if (escuchando) {
      setEscuchando(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'es-PE';
      recognition.interimResults = false;
      recognition.continuous = false;

      recognition.onstart = () => {
        setEscuchando(true);
      };

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      recognition.onresult = (event: any) => {
        const texto = event.results[0]?.[0]?.transcript;
        if (texto) void revisar(texto);
      };

      recognition.onerror = () => {
        setEscuchando(false);
      };

      recognition.onend = () => {
        setEscuchando(false);
      };

      recognition.start();
    } catch {
      setEscuchando(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={toggleGrabacion}
        className={`min-h-11 gap-1.5 text-xs font-medium transition-all ${
          escuchando
            ? 'border-red-500 bg-red-50 text-red-600 animate-pulse dark:bg-red-950/40 dark:text-red-400'
            : 'text-muted-foreground hover:text-foreground'
        } ${className ?? ''}`}
        title={escuchando ? 'Detener dictado' : 'Dictar con el micrófono'}
      >
        {escuchando ? (
          <>
            <MicOff className="size-3.5 text-red-500" />
            <span>Escuchando...</span>
          </>
        ) : (
          <>
            <Mic className="size-3.5" />
            <span>Dictar</span>
          </>
        )}
      </Button>

      <Modal
        abierto={propuesto !== null}
        onCerrar={() => setPropuesto(null)}
        titulo="Revisa el dictado"
        descripcion="Corrige lo que haga falta antes de insertarlo. Los términos técnicos ya se corrigieron con el glosario."
      >
        <textarea
          aria-label="Texto dictado"
          value={editado}
          onChange={(e) => setEditado(e.target.value)}
          rows={5}
          className="w-full rounded-lg border border-input bg-card p-3 text-sm"
        />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" onClick={() => setPropuesto(null)} className="min-h-11">
            Descartar
          </Button>
          <Button type="button" onClick={insertar} disabled={!editado.trim()} className="min-h-11">
            Insertar
          </Button>
        </div>
      </Modal>
    </>
  );
}
