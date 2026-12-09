import { useState } from "react";
import { Mic, MicOff } from "lucide-react";
import { Button } from "./ui";

/** Ditado pelo serviço de reconhecimento do navegador; nenhum áudio é enviado pelo app. */
export function VoiceDictation({ onTranscript, label = "Preencher por voz" }) {
  const [listening, setListening] = useState(false);
  const [message, setMessage] = useState("");
  const SpeechRecognition =
    globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
  function start() {
    if (!SpeechRecognition) {
      setMessage("Reconhecimento de voz indisponível neste navegador. Use Chrome ou Edge atualizado.");
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = "pt-BR";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onstart = () => {
      setListening(true);
      setMessage("Pode falar. Revise os campos antes de salvar.");
    };
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim() || "";
      if (transcript) onTranscript?.(transcript);
      setMessage(transcript ? `Reconhecido: “${transcript}”` : "Não foi possível reconhecer a fala. Tente novamente.");
    };
    recognition.onerror = () => setMessage("O navegador não conseguiu reconhecer a fala. Confira a permissão do microfone.");
    recognition.onend = () => setListening(false);
    try {
      recognition.start();
    } catch {
      setListening(false);
      setMessage("Não foi possível iniciar o microfone.");
    }
  }
  return (
    <div>
      <Button type="button" secondary onClick={start} disabled={listening}>
        {listening ? <MicOff size={16} /> : <Mic size={16} />} {listening ? "Ouvindo…" : label}
      </Button>
      {message && <p className="mt-2 text-xs text-slate-500" aria-live="polite">{message}</p>}
    </div>
  );
}
