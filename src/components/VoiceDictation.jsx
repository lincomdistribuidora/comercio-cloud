import { useEffect, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";
import { Button } from "./ui";

/** Escuta contínua usando a API de voz do navegador, sem gravar amostras no sistema. */
export function VoiceDictation({
  onTranscript,
  onUtterance,
  label = "Ativar Orbit",
  activeLabel = "Parar Orbit",
  onListeningChange,
}) {
  const [listening, setListening] = useState(false);
  const [message, setMessage] = useState("");
  const recognitionRef = useRef(null);
  const activeRef = useRef(false);
  const transcriptRef = useRef("");
  const SpeechRecognition =
    globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;

  useEffect(
    () => () => {
      activeRef.current = false;
      recognitionRef.current?.abort();
      recognitionRef.current = null;
    },
    [],
  );

  function stop() {
    activeRef.current = false;
    setMessage("Orbit está encerrando a escuta...");
    try {
      recognitionRef.current?.stop();
    } catch {
      setListening(false);
      onListeningChange?.(false);
      setMessage("Orbit parou de escutar.");
    }
  }

  function start() {
    if (activeRef.current) return;
    if (!SpeechRecognition) {
      setMessage("Reconhecimento contínuo indisponível neste navegador. Use Chrome ou Edge atualizado.");
      return;
    }
    transcriptRef.current = "";
    onTranscript?.("");
    activeRef.current = true;
    setListening(true);
    onListeningChange?.(true);
    setMessage("Orbit está escutando. Fale uma informação ou operação; você pode parar a qualquer momento.");

    function startRecognition() {
      if (!activeRef.current) return;
      const recognition = new SpeechRecognition();
      let sessionFinal = "";
      const reportedFinalIndexes = new Set();
      recognitionRef.current = recognition;
      recognition.lang = "pt-BR";
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event) => {
        const finalParts = [];
        const interimParts = [];
        const results = Array.from(event.results || []);
        for (let index = 0; index < results.length; index += 1) {
          const result = results[index];
          const part = result[0]?.transcript?.trim();
          if (!part) continue;
          if (result.isFinal) {
            finalParts.push(part);
            if (!reportedFinalIndexes.has(index)) {
              reportedFinalIndexes.add(index);
              onUtterance?.(part);
            }
          } else {
            interimParts.push(part);
          }
        }
        sessionFinal = finalParts.join(" ");
        const heard = [transcriptRef.current, sessionFinal, interimParts.join(" ")]
          .filter(Boolean)
          .join(" ")
          .trim();
        if (heard) {
          onTranscript?.(heard);
          setMessage(`Orbit está interpretando a fala e preparando sugestões: “${heard}”`);
        }
      };
      recognition.onerror = (event) => {
        if (["not-allowed", "service-not-allowed", "audio-capture"].includes(event.error)) {
          activeRef.current = false;
          setListening(false);
          onListeningChange?.(false);
          setMessage("Não consegui acessar o microfone. Confira a permissão do navegador.");
        } else if (event.error !== "no-speech" && event.error !== "aborted") {
          setMessage("A escuta foi interrompida. Toque em Ativar Orbit para continuar.");
        }
      };
      recognition.onend = () => {
        if (sessionFinal) {
          transcriptRef.current = [transcriptRef.current, sessionFinal]
            .filter(Boolean)
            .join(" ")
            .trim();
        }
        if (activeRef.current) {
          globalThis.setTimeout(startRecognition, 250);
        } else {
          setListening(false);
          onListeningChange?.(false);
          setMessage("Orbit parou de escutar.");
        }
      };
      try {
        recognition.start();
      } catch {
        activeRef.current = false;
        setListening(false);
        onListeningChange?.(false);
        setMessage("Não foi possível iniciar o microfone. Confira se outra aba já está usando-o.");
      }
    }

    startRecognition();
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button type="button" secondary={!listening} onClick={listening ? stop : start} aria-pressed={listening}>
        {listening ? <MicOff size={17} /> : <Mic size={17} />}
        {listening ? activeLabel : label}
      </Button>
      <p className={`text-sm ${listening ? "font-semibold text-emerald-700 dark:text-emerald-300" : "text-slate-500"}`} role="status" aria-live="polite">
        {message}
      </p>
    </div>
  );
}
