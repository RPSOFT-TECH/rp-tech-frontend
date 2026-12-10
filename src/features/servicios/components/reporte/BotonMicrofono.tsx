'use client';

// Dictado del procedimiento, la conclusión y las recomendaciones.
//
// RPT-S4-T12 a T14 (versión gratuita): reconoce la voz con el navegador o el
// teclado del celular, corrige el texto con el glosario técnico ("guaiper" ->
// "wiper") y lo muestra para revisarlo antes de insertarlo. Lo que el técnico
// cambia a mano se registra para que el Gerente lo apruebe como variante del
// glosario. Queda preparado para un proveedor de transcripción (Gemini) sin
// cambiar cómo se usa este botón.

import { useEffect, useRef, useState } from 'react';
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

// Lo mínimo del reconocimiento de voz del navegador que se usa aquí.
interface ReconocedorVoz {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

function obtenerReconocimiento(): (new () => ReconocedorVoz) | null {
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null) as (new () => ReconocedorVoz) | null;
}

const ESPERA_INICIO_MS = 4000;
const TECLADO = 'Mientras tanto, usa el micrófono del teclado del celular.';
const MENSAJES: Record<string, string> = {
  'no-soportado': `Este navegador no tiene dictado por voz. Usa Chrome o Edge. ${TECLADO}`,
  'not-allowed': 'El navegador no dio permiso al micrófono. Permítelo en el candado de la barra de direcciones y vuelve a intentar.',
  'service-not-allowed': `Este navegador bloquea el dictado por voz (Brave y algunos otros lo hacen). Usa Chrome o Edge. ${TECLADO}`,
  network: `No se pudo conectar con el servicio de dictado del navegador. Revisa la conexión o usa Chrome o Edge. ${TECLADO}`,
  'audio-capture': 'No se encontró un micrófono. Revisa que esté conectado y que no lo use otra aplicación.',
  'no-speech': 'No se escuchó nada. Revisa que el micrófono correcto esté elegido en el navegador, pulsa Dictar y habla cerca de él.',
  'language-not-supported': `El navegador no reconoce el español para dictar. ${TECLADO}`,
  'sin-inicio': `El navegador no empezó a escuchar. Revisa el permiso del micrófono o usa Chrome o Edge. ${TECLADO}`,
  otro: `No se pudo dictar. ${TECLADO}`,
};

export function BotonMicrofono({ onTexto, className }: BotonMicrofonoProps) {
  const [escuchando, setEscuchando] = useState(false);
  // Texto que propuso el dictado (ya corregido con el glosario) y el que se edita.
  const [propuesto, setPropuesto] = useState<string | null>(null);
  const [editado, setEditado] = useState('');
  // Por qué no se pudo dictar (permiso, conexión, no se oyó nada...).
  const [aviso, setAviso] = useState<string | null>(null);

  const revisar = async (transcrito: string) => {
    const glosario = await cargarGlosario().catch(() => []);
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

  // El reconocimiento en curso, para poder detenerlo, y lo que lleva oído.
  const reconocedor = useRef<ReconocedorVoz | null>(null);
  const oido = useRef('');

  const detener = () => {
    reconocedor.current?.stop();
  };

  const toggleGrabacion = () => {
    setAviso(null);
    if (escuchando) {
      detener();
      return;
    }

    const Reconocimiento = obtenerReconocimiento();
    if (!Reconocimiento) {
      setAviso(MENSAJES['no-soportado']);
      return;
    }

    try {
      const recognition = new Reconocimiento();
      recognition.lang = 'es-PE';
      // Sigue escuchando en las pausas; el técnico lo detiene al terminar.
      recognition.continuous = true;
      recognition.interimResults = true;
      oido.current = '';
      let huboError = false;
      // Si el navegador nunca empieza a escuchar, se avisa en vez de quedar mudo.
      const sinRespuesta = window.setTimeout(() => {
        if (reconocedor.current === recognition && !huboError) {
          recognition.abort();
          setAviso(MENSAJES['sin-inicio']);
        }
      }, ESPERA_INICIO_MS);

      recognition.onstart = () => {
        window.clearTimeout(sinRespuesta);
        setEscuchando(true);
      };

      recognition.onresult = (event) => {
        let finales = '';
        for (let i = 0; i < event.results.length; i++) {
          finales += event.results[i][0]?.transcript ?? '';
        }
        oido.current = finales.trim();
      };

      recognition.onerror = (event) => {
        // "aborted" es cuando el técnico lo detiene; no es un problema.
        if (event.error === 'aborted') return;
        huboError = true;
        setAviso(MENSAJES[event.error] ?? MENSAJES.otro);
      };

      recognition.onend = () => {
        setEscuchando(false);
        reconocedor.current = null;
        const texto = oido.current;
        oido.current = '';
        window.clearTimeout(sinRespuesta);
        if (texto) void revisar(texto);
        // Terminó sin oír nada y sin decir por qué (pasa con algunos micrófonos).
        else if (!huboError) setAviso(MENSAJES['no-speech']);
      };

      reconocedor.current = recognition;
      recognition.start();
    } catch {
      setEscuchando(false);
      setAviso(MENSAJES.otro);
    }
  };

  // Si se sale de la pantalla mientras escucha, se suelta el micrófono.
  useEffect(() => {
    const actual = reconocedor;
    return () => actual.current?.abort();
  }, []);

  return (
    <span className="relative inline-flex">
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
        aria-pressed={escuchando}
      >
        {escuchando ? (
          <>
            <MicOff className="size-3.5 text-red-500" />
            <span>Detener</span>
          </>
        ) : (
          <>
            <Mic className="size-3.5" />
            <span>Dictar</span>
          </>
        )}
      </Button>
      {aviso && (
        <span
          role="alert"
          className="absolute right-0 top-full z-20 mt-1 w-64 rounded-lg border border-destructive/40 bg-card p-2 text-xs text-destructive shadow-md"
        >
          {aviso}
          <button type="button" onClick={() => setAviso(null)} className="mt-1 block font-medium underline">
            Entendido
          </button>
        </span>
      )}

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
    </span>
  );
}
