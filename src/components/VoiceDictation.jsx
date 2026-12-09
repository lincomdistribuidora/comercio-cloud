import { useEffect, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";
import { Button } from "./ui";

/** Escuta contínua sem armazenar gravações; encerra a captura também quando o navegador não dispara onend. */
export function VoiceDictation({
  onTranscript,
  onUtterance,
  label = "Ativar Orbit",
  activeLabel = "Parar Orbit",
  onListeningChange,
  onNewSession,
}) {
  const [listening, setListening] = useState(false);
  const [message, setMessage] = useState("");
  const recognitionRef = useRef(null);
  const activeRef = useRef(false);
  const transcriptRef = useRef("");
  const restartTimerRef = useRef(null);
  const stopTimerRef = useRef(null);
  const SpeechRecognition =
    globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;

  function finish() {
    activeRef.current = false;
    globalThis.clearTimeout(restartTimerRef.current);
    globalThis.clearTimeout(stopTimerRef.current);
    restartTimerRef.current = null;
    stopTimerRef.current = null;
    recognitionRef.current = null;
    setListening(false);
    onListeningChange?.(false);
  }

  useEffect(() => () => {
    activeRef.current = false;
    globalThis.clearTimeout(restartTimerRef.current);
    globalThis.clearTimeout(stopTimerRef.current);
    try { recognitionRef.current?.abort(); } catch { /* já encerrado */ }
    recognitionRef.current = null;
  }, []);

  function stop() {
    activeRef.current = false;
    globalThis.clearTimeout(restartTimerRef.current);
    restartTimerRef.current = null;
    setMessage("Orbit está encerrando a escuta...");
    stopTimerRef.current = globalThis.setTimeout(() => {
      try { recognitionRef.current?.abort(); } catch { /* já encerrado */ }
      finish();
      setMessage("Orbit parou de escutar. O microfone foi liberado.");
    }, 1500);
    try {
      if (recognitionRef.current) recognitionRef.current.stop();
      else {
        finish();
        setMessage("Orbit parou de escutar. O microfone foi liberado.");
      }
    } catch {
      try { recognitionRef.current?.abort(); } catch { /* já encerrado */ }
      finish();
      setMessage("Orbit parou de escutar. O microfone foi liberado.");
    }
  }

  function start() {
    if (activeRef.current) return;
    if (!SpeechRecognition) {
      setMessage("Reconhecimento contínuo indisponível neste navegador. Use Chrome ou Edge atualizado.");
      return;
    }
    activeRef.current = true;
    transcriptRef.current = "";
    onNewSession?.();
    setListening(true);
    onListeningChange?.(true);
    setMessage("Orbit está escutando; suas sugestões permanecem salvas ao pausar.");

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
          } else interimParts.push(part);
        }
        sessionFinal = finalParts.join(" ");
        const heard = [transcriptRef.current, sessionFinal, interimParts.join(" ")]
          .filter(Boolean).join(" ").trim();
        if (heard) {
          onTranscript?.(heard);
          setMessage(`Orbit está interpretando a fala e preparando sugestões: “${heard}”`);
        }
      };
      recognition.onerror = (event) => {
        if (["not-allowed", "service-not-allowed", "audio-capture"].includes(event.error)) {
          activeRef.current = false;
          try { recognition.stop(); } catch { /* evento pode já ter parado */ }
          finish();
          setMessage("Não consegui acessar o microfone. Confira a permissão do navegador.");
        } else if (event.error !== "no-speech" && event.error !== "aborted") {
          setMessage("A escuta foi interrompida. Toque em Ativar Orbit para continuar.");
        }
      };
      recognition.onend = () => {
        if (sessionFinal) transcriptRef.current = [transcriptRef.current, sessionFinal].filter(Boolean).join(" ").trim();
        if (recognitionRef.current === recognition) recognitionRef.current = null;
        if (activeRef.current) {
          restartTimerRef.current = globalThis.setTimeout(startRecognition, 250);
        } else {
          globalThis.clearTimeout(stopTimerRef.current);
          stopTimerRef.current = null;
          setListening(false);
          onListeningChange?.(false);
          setMessage("Orbit parou de escutar. O microfone foi liberado.");
        }
      };
      try { recognition.start(); }
      catch {
        activeRef.current = false;
        try { recognition.abort(); } catch { /* já encerrado */ }
        finish();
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
