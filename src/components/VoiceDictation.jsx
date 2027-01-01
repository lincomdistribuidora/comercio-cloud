import { useEffect, useId, useRef, useState, useLayoutEffect, useImperativeHandle } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, LoaderCircle, Mic, MicOff, MessageCircle, ShieldCheck, Trash2, UserRoundPlus, X } from "lucide-react";
import { Button } from "./ui";
import { compareVoiceEmbedding, extractVoiceEmbedding, prepareVoiceModel, captureVoiceClip } from "../application/voiceSpeaker";
import { deleteLocalVoiceProfile, readLocalVoiceProfile, saveLocalVoiceProfile, voiceProfileKey } from "../application/voiceProfileStore";
import { isFirebase } from "../infrastructure/firebase";

const VOICE_TERMS_VERSION = "voice-profile-v1";
const VOICE_MATCH_THRESHOLD = 0.68;
const ENROLLMENT_SECONDS = 6;
const ENROLLMENT_PHRASE = "Órbita, hoje organizo produtos, bebidas, caixas e garrafas; confira preço, código, quantidade e estoque.";

function VoiceDisclosureIcon({ open }) {
  return (
    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-slate-300 text-slate-700 dark:border-slate-600 dark:text-slate-200" aria-hidden="true">
      <ChevronDown size={16} className={`transition-transform ${open ? "rotate-180" : ""}`} />
    </span>
  );
}

function dispatchVoiceListeningChange(id, listening) {
  try {
    globalThis.dispatchEvent?.(new CustomEvent("orbita:voice-listening-change", {
      detail: { id, listening },
    }));
  } catch { /* CustomEvent indisponível no ambiente */ }
}

/**
 * Captura transcrição pelo navegador. Quando há um perfil, verifica localmente
 * cada bloco de fala antes de enviar a transcrição para a tela de operação.
 */
export function VoiceDictation({
  onTranscript,
  onUtterance,
  onFinalTranscript,
  label = "Ativar Orbit",
  activeLabel = "Parar Orbit",
  onListeningChange,
  onNewSession,
  clearTranscriptSignal = 0,
  member,
  tenantId = "",
  run,
  requireProfile = false,
  contextLabel = "esta operação",
  floating = false,
  showVoicePreference = true,
  settingsPortalId = "",
  settingsPortalTarget = null,
  hideVoiceSettings = false,
  onRequestVoiceSettings,
  formatTranscript = (text) => text,
  onAcceptRecognition,
  acceptRecognitionIconOnly = false,
  onClearRecognition,
  controlRef,
  onStatusChange,
  language = "pt-BR",
}) {
  const voiceInstanceId = useId();
  // SpeechRecognition handlers outlive a render. Always deliver to the latest committed callbacks.
  const callbacksRef = useRef({ onTranscript, onUtterance, onFinalTranscript, formatTranscript, onListeningChange, onNewSession });
  useLayoutEffect(() => {
    callbacksRef.current = { onTranscript, onUtterance, onFinalTranscript, formatTranscript, onListeningChange, onNewSession };
  }, [onTranscript, onUtterance, onFinalTranscript, formatTranscript, onListeningChange, onNewSession]);
  const [listening, setListening] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => { onStatusChange?.(message); }, [message, onStatusChange]);
  const [localProfileState, setLocalProfileState] = useState({ key: "", profile: null, ready: false });
  const [profileOverride, setProfileOverride] = useState(null);
  const [showProfile, setShowProfile] = useState(false);
  const [storageSelection, setStorageSelection] = useState(null);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileProgress, setProfileProgress] = useState("");
  const [profileError, setProfileError] = useState("");
  const [captureProgress, setCaptureProgress] = useState({ sample: 0, seconds: 0 });
  const [modelProgress, setModelProgress] = useState(null);
  const [voicePreferenceState, setVoicePreferenceState] = useState(null);
  const [keepListeningAfterUtterance, setKeepListeningAfterUtterance] = useState(() => {
    const storedKey = member?.uid ? "orbita:voice-continue:" + member.uid : "";
    try { return !storedKey || globalThis.localStorage?.getItem(storedKey) !== "off"; }
    catch { return true; }
  });
  const [conversation, setConversation] = useState([]);
  const [conversationExpanded, setConversationExpanded] = useState(true);
  const [voiceSettingsExpanded, setVoiceSettingsExpanded] = useState(false);
  const [dockOpen, setDockOpen] = useState(false);
  const recognitionRef = useRef(null);
  const activeRef = useRef(false);
  const stopRequestedRef = useRef(false);
  const clearSessionRequestedRef = useRef(false);
  const clearTranscriptSignalRef = useRef(clearTranscriptSignal);
  clearTranscriptSignalRef.current = clearTranscriptSignal;
  const keepListeningAfterUtteranceRef = useRef(keepListeningAfterUtterance);
  const transcriptRef = useRef("");
  const restartTimerRef = useRef(null);
  const stopTimerRef = useRef(null);
  const verifyStreamRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const key = member?.uid && tenantId ? voiceProfileKey(tenantId, member.uid) : "";
  const cloudProfile = member?.voiceProfile?.storage === "cloud" ? member.voiceProfile : null;
  const profileSource = `${key}:${cloudProfile ? JSON.stringify(cloudProfile.updatedAt || cloudProfile.termsAcceptedAt || "cloud") : "device"}`;
  const profile = profileOverride?.source === profileSource
    ? profileOverride.profile
    : cloudProfile || (localProfileState.key === key ? localProfileState.profile : null);
  const profileReady = Boolean(cloudProfile) || !key || (localProfileState.key === key && localProfileState.ready);
  const storageMode = storageSelection?.source === profileSource
    ? storageSelection.value
    : profile?.storage || "device";
  const pendingProfileRef = useRef(profile);
  const SpeechRecognition =
    globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
  const requiresEnrollment = requireProfile && member?.role !== "owner";
  const hasProfile = Array.isArray(profile?.embeddings) && profile.embeddings.length >= 2;
  const preferenceKey = `orbita:voice-match:${key}`;
  const continuousListeningPreferenceKey = member?.uid ? "orbita:voice-continue:" + member.uid : "";
  let devicePreference;
  try {
    const stored = globalThis.localStorage?.getItem(preferenceKey);
    if (stored === "on") devicePreference = true;
    if (stored === "off") devicePreference = false;
  } catch { /* navegador sem armazenamento local */ }
  const voiceRecognitionEnabled = requiresEnrollment || (
    voicePreferenceState?.key === key
      ? voicePreferenceState.enabled
      : member?.voiceRecognitionEnabled ?? devicePreference ?? hasProfile
  );
  const [operationVoiceFilterOverride, setOperationVoiceFilterOverride] = useState(null);
  const operationVoiceFilterEnabled = operationVoiceFilterOverride?.key === key &&
    operationVoiceFilterOverride.defaultEnabled === voiceRecognitionEnabled
    ? operationVoiceFilterOverride.enabled
    : voiceRecognitionEnabled;
  const setOperationVoiceFilterEnabled = (enabled) =>
    setOperationVoiceFilterOverride({ key, defaultEnabled: voiceRecognitionEnabled, enabled });
  const voiceFilterForOperation = requiresEnrollment || operationVoiceFilterEnabled;

  useEffect(() => {
    if (!settingsPortalId) return undefined;
    const openProfile = () => {
      onRequestVoiceSettings?.();
      setShowProfile(true);
      setVoiceSettingsExpanded(true);
    };
    globalThis.addEventListener?.("orbita:voice-open-profile-settings", openProfile);
    return () => globalThis.removeEventListener?.("orbita:voice-open-profile-settings", openProfile);
  }, [settingsPortalId, onRequestVoiceSettings]);

  useEffect(() => {
    pendingProfileRef.current = {
      profile,
      enabled: voiceFilterForOperation,
    };
  }, [profile, voiceFilterForOperation]);

  useEffect(() => {
    transcriptRef.current = "";
    if (!activeRef.current || !recognitionRef.current) return;
    clearSessionRequestedRef.current = true;
    try {
      recognitionRef.current.abort();
    } catch {
      try { recognitionRef.current.stop(); }
      catch { clearSessionRequestedRef.current = false; }
    }
  }, [clearTranscriptSignal]);

  useEffect(() => {
    let enabled = true;
    try {
      enabled = !continuousListeningPreferenceKey ||
        globalThis.localStorage?.getItem(continuousListeningPreferenceKey) !== "off";
    } catch { /* padrão: continuar ouvindo */ }
    keepListeningAfterUtteranceRef.current = enabled;
  }, [continuousListeningPreferenceKey]);

  useEffect(() => {
    const syncPreference = (event) => {
      if (event.detail?.key === key) setVoicePreferenceState({ key, enabled: event.detail.enabled });
    };
    globalThis.addEventListener?.("orbita:voice-preference", syncPreference);
    return () => globalThis.removeEventListener?.("orbita:voice-preference", syncPreference);
  }, [key]);

  useEffect(() => {
    if (!key || cloudProfile) return undefined;
    let active = true;
    readLocalVoiceProfile(key).then((saved) => {
      if (!active) return;
      setLocalProfileState({ key, profile: saved || null, ready: true });
    }).catch((error) => {
      if (active) {
        setProfileError(error.message || "Não foi possível abrir o perfil local.");
        setLocalProfileState({ key, profile: null, ready: true });
      }
    });
    return () => { active = false; };
  }, [key, cloudProfile]);

  function releaseCapture() {
    const recorder = mediaRecorderRef.current;
    mediaRecorderRef.current = null;
    if (recorder && recorder.state !== "inactive") {
      try { recorder.stop(); } catch { /* já encerrado */ }
    }
    verifyStreamRef.current?.getTracks().forEach((track) => track.stop());
    verifyStreamRef.current = null;
  }

  function publishListeningChange(isListening) {
    callbacksRef.current.onListeningChange?.(isListening);
    dispatchVoiceListeningChange(voiceInstanceId, isListening);
  }

  function finish() {
    activeRef.current = false;
    stopRequestedRef.current = false;
    globalThis.clearTimeout(restartTimerRef.current);
    globalThis.clearTimeout(stopTimerRef.current);
    restartTimerRef.current = null;
    stopTimerRef.current = null;
    recognitionRef.current = null;
    releaseCapture();
    setListening(false);
    publishListeningChange(false);
  }

  useEffect(() => {
    const stopForNavigation = () => {
      if (!activeRef.current) return;
      activeRef.current = false;
      stopRequestedRef.current = false;
      globalThis.clearTimeout(restartTimerRef.current);
      globalThis.clearTimeout(stopTimerRef.current);
      restartTimerRef.current = null;
      stopTimerRef.current = null;
      try { recognitionRef.current?.abort(); } catch { /* já encerrado */ }
      recognitionRef.current = null;
      const recorder = mediaRecorderRef.current;
      mediaRecorderRef.current = null;
      if (recorder && recorder.state !== "inactive") {
        try { recorder.stop(); } catch { /* já encerrado */ }
      }
      verifyStreamRef.current?.getTracks().forEach((track) => track.stop());
      verifyStreamRef.current = null;
      setListening(false);
      setMessage("Órbit parou de escutar. O microfone foi liberado.");
      callbacksRef.current.onListeningChange?.(false);
      dispatchVoiceListeningChange(voiceInstanceId, false);
    };
    const stopForOtherInstance = (event) => {
      if (event.detail?.id === voiceInstanceId || !activeRef.current) return;
      activeRef.current = false;
      stopRequestedRef.current = false;
      globalThis.clearTimeout(restartTimerRef.current);
      globalThis.clearTimeout(stopTimerRef.current);
      restartTimerRef.current = null;
      stopTimerRef.current = null;
      try { recognitionRef.current?.abort(); } catch { /* já encerrado */ }
      recognitionRef.current = null;
      const recorder = mediaRecorderRef.current;
      mediaRecorderRef.current = null;
      if (recorder && recorder.state !== "inactive") {
        try { recorder.stop(); } catch { /* já encerrado */ }
      }
      verifyStreamRef.current?.getTracks().forEach((track) => track.stop());
      verifyStreamRef.current = null;
      setListening(false);
      setMessage("O microfone foi transferido para outra operação.");
      callbacksRef.current.onListeningChange?.(false);
      dispatchVoiceListeningChange(voiceInstanceId, false);
    };
    globalThis.addEventListener?.("orbita:exclusive-voice", stopForOtherInstance);
    globalThis.addEventListener?.("orbita:stop-voice", stopForNavigation);
    return () => {
      globalThis.removeEventListener?.("orbita:exclusive-voice", stopForOtherInstance);
      globalThis.removeEventListener?.("orbita:stop-voice", stopForNavigation);
      const wasListening = activeRef.current;
      activeRef.current = false;
      globalThis.clearTimeout(restartTimerRef.current);
      globalThis.clearTimeout(stopTimerRef.current);
      try { recognitionRef.current?.abort(); } catch { /* já encerrado */ }
      try { mediaRecorderRef.current?.stop(); } catch { /* já encerrado */ }
      verifyStreamRef.current?.getTracks().forEach((track) => track.stop());
      verifyStreamRef.current = null;
      mediaRecorderRef.current = null;
      if (wasListening) { callbacksRef.current.onListeningChange?.(false); dispatchVoiceListeningChange(voiceInstanceId, false); }
    };
  }, [voiceInstanceId]);

  function changeKeepListeningPreference(enabled) {
    keepListeningAfterUtteranceRef.current = enabled;
    setKeepListeningAfterUtterance(enabled);
    try {
      if (continuousListeningPreferenceKey) {
        globalThis.localStorage?.setItem(continuousListeningPreferenceKey, enabled ? "on" : "off");
      }
    } catch { /* preferência continuará ativa nesta sessão */ }
  }

  function persistVoicePreference(enabled, activeProfile = profile) {
    setVoicePreferenceState({ key, enabled });
    pendingProfileRef.current = { profile: activeProfile, enabled: requiresEnrollment || enabled };
    try {
      if (key) globalThis.localStorage?.setItem(preferenceKey, enabled ? "on" : "off");
    } catch { /* preferência continuará ativa nesta sessão */ }
    globalThis.dispatchEvent?.(new CustomEvent("orbita:voice-preference", {
      detail: { key, enabled },
    }));
  }

  function changeVoicePreference(enabled) {
    if (requiresEnrollment && !enabled) return;
    persistVoicePreference(enabled);
    if (!enabled && activeRef.current) stop();
    if (enabled && !hasProfile) {
      requestVoiceProfileSettings();
      setMessage("Cadastre seu perfil de voz para ativar o filtro.");
    }
  }

  function requestVoiceProfileSettings() {
    setShowProfile(true);
    setVoiceSettingsExpanded(true);
    setProfileError("");
    onRequestVoiceSettings?.();
    if (hideVoiceSettings) {
      globalThis.dispatchEvent?.(new CustomEvent("orbita:voice-open-profile-settings"));
    }
  }

  async function enroll() {
    if (!key || !member?.uid) {
      setProfileError("Entre em um estabelecimento para configurar seu perfil de voz.");
      return;
    }
    if (!termsAccepted) {
      setProfileError("Aceite os termos do recurso de voz antes de cadastrar o perfil.");
      return;
    }
    if (storageMode === "cloud" && !isFirebase) {
      setProfileError("A sincronização em nuvem fica disponível no ambiente Firebase.");
      return;
    }
    setProfileBusy(true);
    setProfileError("");
    setModelProgress(null);
    setCaptureProgress({ sample: 0, seconds: 0 });
    setProfileProgress("Carregando o modelo de voz no aparelho. Na primeira vez pode levar alguns minutos…");
    try {
      await prepareVoiceModel((progress) => {
        setModelProgress(progress);
        setProfileProgress(progress.message);
      });
      const embeddings = [];
      for (let sample = 1; sample <= 3; sample += 1) {
        setCaptureProgress({ sample, seconds: 0 });
        setProfileProgress(`Amostra ${sample} de 3: leia a frase exibida em ritmo natural.`);
        const clip = await captureVoiceClip({
          seconds: ENROLLMENT_SECONDS,
          onTick: (seconds) => setCaptureProgress({ sample, seconds }),
        });
        setCaptureProgress({ sample, seconds: ENROLLMENT_SECONDS });
        setProfileProgress(`Analisando amostra ${sample} de 3 no aparelho…`);
        embeddings.push(await extractVoiceEmbedding(clip));
      }
      const next = {
        storage: storageMode,
        embeddings,
        model: "sherpaw-campplus-zh-en-advanced@5fc23543",
        termsVersion: VOICE_TERMS_VERSION,
        termsAcceptedAt: new Date().toISOString(),
      };
      if (storageMode === "cloud") {
        await run("voiceProfile", { profile: next });
      } else {
        if (isFirebase) await run("voiceConsent", { accepted: true, termsVersion: VOICE_TERMS_VERSION, storage: "device" });
        await saveLocalVoiceProfile(key, next);
        setLocalProfileState({ key, profile: next, ready: true });
      }
      setProfileOverride({ source: profileSource, profile: next });
      setLocalProfileState({ key, profile: storageMode === "device" ? next : null, ready: true });
      pendingProfileRef.current = { profile: next, enabled: true };
      persistVoicePreference(true, next);
      setTermsAccepted(false);
      setProfileProgress("Perfil salvo. As gravações usadas no cadastro foram descartadas.");
    } catch (error) {
      setProfileError(error.message || "Não foi possível cadastrar o perfil de voz.");
      setProfileProgress("");
      setCaptureProgress({ sample: 0, seconds: 0 });
      setModelProgress(null);
    } finally {
      setProfileBusy(false);
    }
  }

  async function moveProfile() {
    if (!profile || storageMode === profile.storage || profileBusy) return;
    if (storageMode === "cloud" && !isFirebase) {
      setProfileError("A sincronização em nuvem fica disponível no ambiente Firebase.");
      return;
    }
    setProfileBusy(true);
    setProfileError("");
    try {
      const next = { ...profile, storage: storageMode };
      if (storageMode === "cloud") {
        await run("voiceProfile", { profile: next });
        await deleteLocalVoiceProfile(key);
      } else {
        await saveLocalVoiceProfile(key, next);
        setLocalProfileState({ key, profile: next, ready: true });
        await run("voiceProfile", { remove: true, storage: "device" });
      }
      setProfileOverride({ source: profileSource, profile: next });
      setProfileProgress(storageMode === "cloud" ? "Perfil sincronizado com sua conta." : "Perfil transferido para este aparelho.");
    } catch (error) {
      setProfileError(error.message || "Não foi possível mover o perfil.");
    } finally {
      setProfileBusy(false);
    }
  }

  async function removeProfile() {
    if (!profile || profileBusy) return;
    setProfileBusy(true);
    setProfileError("");
    try {
      if (profile.storage === "cloud") await run("voiceProfile", { remove: true, revokeConsent: true });
      else {
        await deleteLocalVoiceProfile(key);
        setLocalProfileState({ key, profile: null, ready: true });
        if (isFirebase) await run("voiceConsent", { revoked: true });
      }
      setProfileOverride({ source: profileSource, profile: null });
      pendingProfileRef.current = null;
      setProfileProgress("Perfil de voz removido.");
    } catch (error) {
      setProfileError(error.message || "Não foi possível remover o perfil.");
    } finally {
      setProfileBusy(false);
    }
  }

  function finishRecognition(recognition, sessionFinal, reportedParts, recorder, chunks) {
    return new Promise((resolve) => {
      let delivered = false;
      const complete = async () => {
        if (recognitionRef.current === recognition) recognitionRef.current = null;
        if (!activeRef.current) { resolve(false); return; }
        let accepted = true;
        const voiceState = pendingProfileRef.current || {};
        const enrolled = voiceState.profile;
        if (voiceState.enabled && enrolled?.embeddings?.length && sessionFinal) {
          try {
            const blob = new Blob(chunks, { type: recorder?.mimeType || "audio/webm" });
            const embedding = await extractVoiceEmbedding(blob);
            accepted = compareVoiceEmbedding(embedding, enrolled.embeddings) >= VOICE_MATCH_THRESHOLD;
          } catch (error) {
            accepted = false;
            setMessage(error.message || "Não consegui validar este trecho de fala.");
          }
          if (!accepted) {
            setMessage("Não consegui confirmar sua voz neste trecho. Nenhuma sugestão foi aplicada; tente falar mais perto do microfone.");
            setConversation((items) => [...items, { role: "orbit", text: "Não consegui confirmar a voz. A fala não foi enviada ao formulário." }].slice(-8));
          }
        }
        if (!activeRef.current) { resolve(false); return; }
        if (accepted && sessionFinal) {
          transcriptRef.current = [transcriptRef.current, sessionFinal].filter(Boolean).join(" ").trim();
          for (const part of reportedParts) {
            callbacksRef.current.onUtterance?.(part);
            if (voiceState.enabled && enrolled?.embeddings?.length) callbacksRef.current.onFinalTranscript?.(part);
          }
          const formatted = callbacksRef.current.formatTranscript(sessionFinal);
          setConversation((items) => [
            ...items,
            { role: "user", text: formatted },
            {
              role: "orbit",
              text: voiceState.enabled && enrolled?.embeddings?.length
                ? "Voz reconhecida. Preparei a sugestão no formulário; confira antes de salvar."
                : "Fala reconhecida. Preparei a sugestão no formulário; confira antes de salvar.",
            },
          ].slice(-8));
          const heard = [transcriptRef.current].filter(Boolean).join(" ").trim();
          callbacksRef.current.onTranscript?.(heard);
          setMessage(voiceState.enabled && enrolled?.embeddings?.length ? "Voz reconhecida neste aparelho; confira a sugestão antes de salvar." : `Órbit preparou sugestões: “${heard}”`);
          delivered = true;
        }
        resolve(delivered);
      };
      if (recorder && recorder.state !== "inactive") {
        recorder.addEventListener("stop", complete, { once: true });
        try { recorder.stop(); } catch { complete(); }
      } else complete();
    });
  }

  function stop() {
    if (!activeRef.current) return;
    stopRequestedRef.current = true;
    globalThis.clearTimeout(restartTimerRef.current);
    restartTimerRef.current = null;
    setMessage("Orbit está encerrando a escuta…");
    stopTimerRef.current = globalThis.setTimeout(() => {
      if (!stopRequestedRef.current) return;
      try { recognitionRef.current?.abort(); } catch { /* já encerrado */ }
      finish();
      setMessage("Órbit parou de escutar. O microfone foi liberado.");
    }, 10000);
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

  async function start() {
    if (activeRef.current) return;
    if (!profileReady) {
      setMessage("Carregando o perfil de voz…");
      return;
    }
    if (voiceFilterForOperation && !hasProfile) {
      requestVoiceProfileSettings();
      setMessage(requiresEnrollment
        ? "A empresa exige o cadastro do perfil de voz antes de usar o Orbit pelo microfone."
        : "O filtro de voz está ativado. Cadastre seu perfil ou desative o filtro para continuar sem essa etapa.");
      return;
    }
    if (!SpeechRecognition) {
      setMessage("Reconhecimento de fala indisponível neste navegador. Use Chrome ou Edge atualizado.");
      return;
    }
    globalThis.dispatchEvent?.(new CustomEvent("orbita:exclusive-voice", { detail: { id: voiceInstanceId } }));
    activeRef.current = true;
    stopRequestedRef.current = false;
    transcriptRef.current = "";
    clearSessionRequestedRef.current = false;
    callbacksRef.current.onNewSession?.();
    setListening(true);
    publishListeningChange(true);
    setMessage(voiceFilterForOperation ? "Órbit está escutando e validará sua voz neste aparelho…" : "Órbit está escutando sem filtro de voz; suas sugestões aparecem no formulário.");
    if (voiceFilterForOperation && hasProfile) {
      try {
        setMessage("Preparando o filtro de voz neste aparelho…");
        await prepareVoiceModel((progress) => setMessage(progress.message));
        if (!activeRef.current) { finish(); return; }
        if (!navigator.mediaDevices?.getUserMedia || !globalThis.MediaRecorder)
          throw new Error("A validação local requer Chrome ou Edge atualizado em HTTPS/localhost.");
        verifyStreamRef.current = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        if (!activeRef.current) { releaseCapture(); return; }
      } catch (error) {
        finish();
        setMessage(error.message || "Não consegui abrir o microfone para validar a voz.");
        return;
      }
    }
    startRecognition();
  }

  function startRecognition() {
    if (!activeRef.current) return;
    const recognitionClearSignal = clearTranscriptSignalRef.current;
    const recognition = new SpeechRecognition();
    let sessionFinal = "";
    const reportedParts = [];
    const reportedFinalIndexes = new Set();
    let recorder = null;
    const chunks = [];
    if (pendingProfileRef.current?.enabled && pendingProfileRef.current?.profile?.embeddings?.length && verifyStreamRef.current) {
      const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"].find((type) => MediaRecorder.isTypeSupported(type)) || "";
      recorder = new MediaRecorder(verifyStreamRef.current, mimeType ? { mimeType } : undefined);
      recorder.addEventListener("dataavailable", (event) => { if (event.data?.size) chunks.push(event.data); });
      mediaRecorderRef.current = recorder;
      recorder.start(500);
    }
    recognitionRef.current = recognition;
    recognition.lang = language;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      if (!activeRef.current || recognitionRef.current !== recognition) return;
      if (clearSessionRequestedRef.current || clearTranscriptSignalRef.current !== recognitionClearSignal) return;
      const finalParts = [];
      const newFinalParts = [];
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
            reportedParts.push(part);
            newFinalParts.push(part);
          }
        } else interimParts.push(part);
      }
      sessionFinal = finalParts.join(" ");
      if (pendingProfileRef.current?.enabled && pendingProfileRef.current?.profile?.embeddings?.length) {
        if (sessionFinal || interimParts.length) setMessage("Fala capturada; aguardando validação local do perfil…");
        return;
      }
      if (newFinalParts.length) {
        // Unfiltered final segments are safe to review immediately. Verification-mode
        // segments are delivered only after the local voice check in finishRecognition.
        for (const part of newFinalParts) callbacksRef.current.onFinalTranscript?.(part);
        const formatted = callbacksRef.current.formatTranscript(newFinalParts.join(" "));
        setConversation((items) => [...items, { role: "user", text: formatted }].slice(-8));
      }
      const heard = [transcriptRef.current, sessionFinal, interimParts.join(" ")]
        .filter(Boolean).join(" ").trim();
      if (heard) {
        callbacksRef.current.onTranscript?.(heard);
        setMessage(`Orbit está interpretando a fala e preparando sugestões: “${heard}”`);
      }
    };
    recognition.onerror = (event) => {
      if (recognitionRef.current !== recognition) return;
      if (["not-allowed", "service-not-allowed", "audio-capture"].includes(event.error)) {
        activeRef.current = false;
        try { recognition.stop(); } catch { /* evento pode já ter parado */ }
        finish();
        setMessage("Não consegui acessar o microfone. Confira a permissão do navegador.");
      } else if (event.error !== "no-speech" && event.error !== "aborted") {
        setMessage("A escuta foi interrompida. Toque em Ativar Orbit para continuar.");
      }
    };
    recognition.onend = async () => {
      if (recognitionRef.current !== recognition) return;
      const transcriptWasCleared = clearSessionRequestedRef.current ||
        clearTranscriptSignalRef.current !== recognitionClearSignal;
      if (transcriptWasCleared) {
        clearSessionRequestedRef.current = false;
        if (recorder && recorder.state !== "inactive") {
          const done = new Promise((resolve) => recorder.addEventListener("stop", resolve, { once: true }));
          try { recorder.stop(); await done; } catch { /* já encerrado */ }
        }
        if (!activeRef.current) { finish(); return; }
        if (stopRequestedRef.current) {
          finish();
          setMessage("Órbit parou de escutar. O microfone foi liberado.");
          return;
        }
        restartTimerRef.current = globalThis.setTimeout(startRecognition, 100);
        return;
      }
      if (!activeRef.current) {
        if (recorder && recorder.state !== "inactive") {
          const done = new Promise((resolve) => recorder.addEventListener("stop", resolve, { once: true }));
          try { recorder.stop(); await done; } catch { /* já encerrado */ }
        }
        finish();
        return;
      }
      const delivered = await finishRecognition(recognition, sessionFinal, reportedParts, recorder, chunks);
      if (!activeRef.current) return;
      if (stopRequestedRef.current) {
        finish();
        setMessage("Órbit parou de escutar. O microfone foi liberado.");
        return;
      }
      if (!keepListeningAfterUtteranceRef.current && delivered) {
        finish();
        setMessage("Sugestão preparada. O microfone foi parado conforme sua preferência.");
        return;
      }
      restartTimerRef.current = globalThis.setTimeout(startRecognition, 250);
    };
    try { recognition.start(); }
    catch {
      activeRef.current = false;
      try { recognition.abort(); } catch { /* já encerrado */ }
      finish();
      setMessage("Não foi possível iniciar o microfone. Confira se outra aba já está usando-o.");
    }
  }

  useImperativeHandle(controlRef, () => ({
    toggle() {
      if (activeRef.current) stop();
      else if (profileBusy) setMessage("Aguarde a conclusão da configuração de voz.");
      else void start();
    },
  }));
  const capturePercent = captureProgress.sample
    ? Math.round(((captureProgress.sample - 1 + captureProgress.seconds / ENROLLMENT_SECONDS) / 3) * 100)
    : 0;

  const voiceSettingsPanel = (
          <details
            open={voiceSettingsExpanded}
            onToggle={(event) => setVoiceSettingsExpanded(event.currentTarget.open)}
            className="rounded-xl border border-cyan-300/40 bg-cyan-50/40 text-sm dark:border-cyan-800 dark:bg-cyan-950/20"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl p-3 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600">
              <span>Configurações de voz</span>
              <VoiceDisclosureIcon open={voiceSettingsExpanded} />
            </summary>
            <div className="space-y-3 border-t border-cyan-300/40 p-3 dark:border-cyan-800">
              {showVoicePreference && (
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-cyan-300/30 bg-white/70 p-3 text-sm dark:bg-slate-950/30">
                  <input
                    className="mt-0.5 h-4 w-4 shrink-0"
                    type="checkbox"
                    checked={voiceRecognitionEnabled}
                    disabled={requiresEnrollment || profileBusy}
                    onChange={(event) => changeVoicePreference(event.target.checked)}
                  />
                  <span>
                    <span className="block font-semibold">{requiresEnrollment ? "Reconhecimento de voz obrigatório pela empresa" : "Usar reconhecimento de voz por padrão"}</span>
                    <span className="mt-1 block text-xs text-slate-600 dark:text-slate-300">
                      {requiresEnrollment
                        ? "O filtro fica ligado para funcionários e não pode ser desativado nesta empresa."
                        : "Preferência salva neste aparelho. O controle ao lado do microfone pode ser desativado somente para a operação atual."}
                    </span>
                  </span>
                </label>
              )}
              {(!requiresEnrollment || hasProfile) && (
                <Button type="button" secondary onClick={() => { setShowProfile((value) => !value); setProfileError(""); }} disabled={profileBusy}>
                  {hasProfile ? <ShieldCheck size={16} /> : <UserRoundPlus size={16} />}
                  {showProfile ? "Fechar cadastro de voz" : hasProfile ? "Gerenciar minha voz" : "Cadastrar minha voz"}
                </Button>
              )}
            </div>
          {showProfile && (
            <section className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm dark:border-slate-700 dark:bg-slate-900/60" aria-label="Configuração do perfil de voz">
              <div>
                <h3 className="font-semibold">Perfil de voz do Órbit</h3>
                <p className="mt-1 text-slate-600 dark:text-slate-300">As gravações de cadastro e a validação biométrica são processadas no aparelho e descartadas. O perfil numérico pode ficar só neste aparelho ou sincronizado com a conta; o registro do aceite dos termos fica no cadastro deste estabelecimento. A transcrição usa o serviço de fala do navegador, que pode processar áudio conforme as configurações e a política do próprio navegador. O filtro é experimental e pode errar; não substitui o login nem a conferência de operações importantes.</p>
              </div>
              <label className="block">
                <span className="mb-1 block font-medium">Onde salvar meu perfil</span>
                <select value={storageMode} disabled={profileBusy} onChange={(event) => setStorageSelection({ source: profileSource, value: event.target.value })} className="w-full sm:max-w-sm">
                  <option value="device">Somente neste aparelho</option>
                  <option value="cloud" disabled={!isFirebase}>Sincronizar com minha conta na nuvem</option>
                </select>
              </label>
              {profile && profile.storage !== storageMode && (
                <Button type="button" secondary disabled={profileBusy} onClick={moveProfile}>
                  {profileBusy && <LoaderCircle size={15} className="animate-spin" />}
                  Mover perfil {storageMode === "cloud" ? "para a nuvem" : "para este aparelho"}
                </Button>
              )}
              {profile && (
                <p className="text-xs text-slate-500 dark:text-slate-400">Perfil salvo {profile.storage === "cloud" ? "na nuvem desta empresa" : "neste aparelho"}. O aceite fica registrado no estabelecimento.</p>
              )}
              {!profile && (
                <>
                  <div className="rounded-lg border border-cyan-300/40 bg-cyan-50 p-3 dark:bg-cyan-950/40">
                    <p className="text-xs font-semibold uppercase tracking-wide text-cyan-800 dark:text-cyan-200">Leia a mesma frase nas três amostras</p>
                    <p className="mt-2 text-base font-semibold leading-relaxed text-slate-900 dark:text-white">“{ENROLLMENT_PHRASE}”</p>
                    <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">Fale perto do microfone, em ritmo natural e sem outra pessoa falando. Cada amostra leva {ENROLLMENT_SECONDS} segundos.</p>
                  </div>
                  {profileBusy && (
                    <div className="space-y-2 rounded-lg border border-slate-200 p-3 dark:border-slate-700" role="status" aria-live="polite">
                      <div className="flex items-center gap-2 text-sm font-medium">
                        <LoaderCircle size={16} className="animate-spin text-cyan-500" />
                        <span>{profileProgress}</span>
                      </div>
                      {modelProgress?.percent != null && (
                        <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700" role="progressbar" aria-label="Carregamento do modelo de voz" aria-valuemin="0" aria-valuemax="100" aria-valuenow={modelProgress.percent}>
                          <div className="h-full bg-cyan-400 transition-all" style={{ width: modelProgress.percent + "%" }} />
                        </div>
                      )}
                      {captureProgress.sample > 0 && (
                        <>
                          <p className="text-xs text-slate-500">Amostra {captureProgress.sample} de 3 · {captureProgress.seconds} de {ENROLLMENT_SECONDS} segundos · {captureProgress.seconds >= ENROLLMENT_SECONDS ? "analisando" : "fale a frase agora"}</p>
                          <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700" role="progressbar" aria-label={"Progresso das amostras de voz " + capturePercent + "%"} aria-valuemin="0" aria-valuemax="100" aria-valuenow={capturePercent}>
                            <div className="h-full bg-emerald-500 transition-all" style={{ width: capturePercent + "%" }} />
                          </div>
                        </>
                      )}
                    </div>
                  )}
                  <details className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                    <summary className="cursor-pointer font-medium">Termos do recurso de voz</summary>
                    <div className="mt-2 space-y-2 text-slate-600 dark:text-slate-300">
                      <p>Ao aceitar, você autoriza o uso de três amostras curtas para gerar um perfil biométrico de voz destinado a filtrar comandos enviados ao Órbit neste estabelecimento. As gravações não são mantidas pelo Órbita; somente os vetores do perfil e o registro do aceite são salvos no local escolhido.</p>
                      <p>Se escolher sincronização, o perfil fica associado à sua conta neste estabelecimento e pode ser removido por você a qualquer momento. Se o administrador exigir cadastro, o microfone do Órbit ficará indisponível para você até concluir o cadastro, mas as demais funções do sistema permanecem acessíveis.</p>
                      <p>O reconhecimento pode errar, não confirma identidade com garantia e não substitui senha, login ou conferência humana. A transcrição continua dependendo do serviço de fala disponível no navegador.</p>
                    </div>
                  </details>
                  <label className="flex items-start gap-2">
                    <input type="checkbox" checked={termsAccepted} disabled={profileBusy} onChange={(event) => setTermsAccepted(event.target.checked)} />
                    <span>Li e aceito os termos do recurso de voz, incluindo o processamento biométrico descrito acima.</span>
                  </label>
                  <Button type="button" disabled={!termsAccepted || profileBusy} onClick={enroll}>
                    {profileBusy ? <LoaderCircle size={16} className="animate-spin" /> : <Mic size={16} />}
                    {profileBusy ? "Preparando cadastro…" : "Começar cadastro guiado"}
                  </Button>
                </>
              )}
              {profileProgress && <p role="status" className="text-emerald-700 dark:text-emerald-300">{profileProgress}</p>}
              {profileError && <p role="alert" className="text-red-700 dark:text-red-300">{profileError}</p>}
              {profile && (
                <Button type="button" secondary disabled={profileBusy} onClick={removeProfile}>
                  {profileBusy ? <LoaderCircle size={16} className="animate-spin" /> : <Trash2 size={16} />}
                  Remover meu perfil de voz
                </Button>
              )}
            </section>
          )}
          </details>
  );

  return (
    <div className={floating
      ? "fixed bottom-16 right-3 z-50 w-[min(32rem,calc(100vw-1.5rem))] md:static md:w-auto md:max-h-none md:overflow-visible md:border-0 md:bg-transparent md:p-0 md:shadow-none " + (dockOpen ? "max-h-[72vh] overflow-y-auto rounded-2xl border border-cyan-300/40 bg-slate-950 p-3 shadow-2xl" : "max-h-14 overflow-hidden rounded-full border border-cyan-300/50 bg-slate-950 p-1.5 shadow-xl")
      : "space-y-3"}>
      {floating && (
        <div className="flex items-center justify-between gap-3 md:hidden">
          <div className="flex min-w-0 items-center gap-2 text-sm font-semibold text-white">
            {listening ? <LoaderCircle size={18} className="shrink-0 animate-spin text-cyan-300" /> : <MessageCircle size={18} className="shrink-0 text-cyan-300" />}
            <span className="truncate">{listening ? "Órbit está ouvindo" : "Ajuda do Órbit · " + contextLabel}</span>
          </div>
          <Button type="button" secondary className="shrink-0 px-2 py-1 text-xs" onClick={() => setDockOpen((open) => !open)} disabled={profileBusy} aria-expanded={dockOpen} aria-label={dockOpen ? "Minimizar ajuda do Órbit" : "Abrir ajuda do Órbit"}>
            {dockOpen ? <X size={16} /> : <Mic size={16} />}
            {dockOpen ? "Minimizar" : "Falar"}
          </Button>
        </div>
      )}
      <div className={floating && !dockOpen ? "hidden md:block" : ""}>
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" secondary={!listening} onClick={listening ? stop : start} aria-pressed={listening} disabled={!profileReady || profileBusy}>
              {profileBusy || (listening && voiceFilterForOperation) ? <LoaderCircle size={17} className="animate-spin" /> : listening ? <MicOff size={17} /> : <Mic size={17} />}
              {listening ? activeLabel : voiceFilterForOperation && !hasProfile ? "Cadastrar voz para ativar" : label}
            </Button>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-cyan-300/40 px-3 py-2 text-xs dark:border-cyan-800" title="Usa por padrão a preferência salva; desmarque para falar sem o filtro biométrico nesta operação">
              <input
                className="h-4 w-4 shrink-0"
                type="checkbox"
                checked={voiceFilterForOperation}
                disabled={requiresEnrollment || profileBusy}
                onChange={(event) => {
                  const enabled = event.target.checked;
                  setOperationVoiceFilterEnabled(enabled);
                  if (!enabled && activeRef.current) stop();
                  if (enabled && !hasProfile) {
                    requestVoiceProfileSettings();
                    setMessage("Cadastre seu perfil de voz ou desative o filtro para esta operação.");
                  }
                }}
                aria-label="Usar reconhecimento de voz nesta operação"
              />
              <span>Usar reconhecimento nesta operação</span>
            </label>
            {showVoicePreference && (
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700" title="Preferência salva neste aparelho">
                <input
                  className="h-4 w-4 shrink-0"
                  type="checkbox"
                  checked={keepListeningAfterUtterance}
                  onChange={(event) => changeKeepListeningPreference(event.target.checked)}
                  aria-label="Continuar escutando após cada sugestão"
                />
                <span>Continuar após sugestão</span>
              </label>
            )}
            <p className={`text-sm ${listening ? "font-semibold text-emerald-700 dark:text-emerald-300" : "text-slate-500"}`} role="status" aria-live="polite">
              {!profileReady ? <span className="inline-flex items-center gap-2"><LoaderCircle size={14} className="animate-spin" /> Carregando seu perfil de voz…</span> : message || (requiresEnrollment && !hasProfile ? "A empresa exige o cadastro do perfil de voz para usar o microfone." : "")}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 text-sm dark:border-slate-700 dark:bg-slate-900/60">
            <div className="flex items-center justify-between gap-2 rounded-xl p-2">
              <button
                type="button"
                className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-lg p-1 text-left font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600"
                aria-expanded={conversationExpanded}
                onClick={() => setConversationExpanded((open) => !open)}
              >
                <span>Conversa com o Órbit · {contextLabel}</span>
                <span aria-hidden="true">{conversationExpanded ? "⌃" : "⌄"}</span>
              </button>
              <button
                type="button"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-slate-300 bg-white p-0 leading-none text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 [&_svg]:block"
                aria-label="Limpar todo o histórico da conversa"
                title="Limpar todo o histórico da conversa"
                disabled={!conversation.length}
                onClick={() => {
                  setConversation([]);
                  transcriptRef.current = "";
                }}
              >
                <Trash2 size={16} aria-hidden="true" />
              </button>
            </div>
            {conversationExpanded && <div className="border-t border-slate-200 p-3 dark:border-slate-700">
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              {voiceFilterForOperation
                ? "Sua fala será conferida no aparelho antes de virar sugestão."
                : "Fale naturalmente; as sugestões aparecerão no formulário para você revisar."}
            </p>
            {conversation.length > 0 ? (
              <ol className="mt-2 max-h-36 space-y-2 overflow-y-auto" aria-label="Conversa recente com o Órbit">
                {conversation.map((item, index) => (
                  <li key={index + "-" + item.role} className={item.role === "user" ? "rounded-lg bg-white px-3 py-2 text-slate-800 dark:bg-slate-800 dark:text-slate-100" : "rounded-lg bg-cyan-50 px-3 py-2 text-cyan-950 dark:bg-cyan-950/50 dark:text-cyan-100"}>
                    <p><span className="mr-1 font-semibold">{item.role === "user" ? "Você:" : "Órbit:"}</span>{item.role === "user" ? formatTranscript(item.text) : item.text}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                        {item.role === "user" && onAcceptRecognition && (
                          acceptRecognitionIconOnly ? (
                            <button
                              type="button"
                              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-slate-300 bg-white p-0 text-slate-700 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                              aria-label="Aceitar este reconhecimento de fala"
                              title="Aceitar este reconhecimento de fala"
                              onClick={() => onAcceptRecognition(item.text)}
                            >
                              <Check size={16} aria-hidden="true" />
                            </button>
                          ) : (
                            <Button
                              type="button"
                              secondary
                              className="px-3 py-1.5 text-xs"
                              aria-label="Aceitar este reconhecimento de fala"
                              title="Aceitar este reconhecimento de fala"
                              onClick={() => onAcceptRecognition(item.text)}
                            >
                              Aceitar este reconhecimento de fala
                            </Button>
                          )
                        )}
                        <button type="button" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-slate-300 bg-white p-0 leading-none text-slate-700 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 [&_svg]:block" aria-label="Limpar mensagem do histórico" title="Limpar mensagem do histórico" onClick={() => {
                          setConversation((items) => items.filter((_, messageIndex) => messageIndex !== index && !(item.role === "user" && messageIndex === index + 1 && items[messageIndex]?.role === "orbit")));
                          if (item.role === "user") onClearRecognition?.(item.text);
                        }}>
                          <Trash2 size={16} aria-hidden="true" />
                        </button>
                      </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-2 text-xs text-slate-500">Ainda não há falas nesta conversa. O formulário continua visível atrás deste painel.</p>
            )}
            {floating && <Button type="button" secondary className="mt-2 px-3 py-1.5 text-xs md:hidden" onClick={() => setDockOpen(false)}>Ver formulário</Button>}
            </div>}
          </div>
          {!hideVoiceSettings && (settingsPortalId
            ? settingsPortalTarget ? createPortal(voiceSettingsPanel, settingsPortalTarget) : null
            : voiceSettingsPanel)}
        </div>
      </div>
    </div>
  );
}

