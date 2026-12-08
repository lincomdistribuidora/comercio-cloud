import { useState, useRef, useEffect, useLayoutEffect } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "./ui";
/** Leitura no dispositivo: câmera só abre por ação explícita, sem envio de vídeo. */
export function BarcodeCamera({ onRead }) {
  const { t } = useTranslation(),
    [open, setOpen] = useState(false),
    [error, setError] = useState("");
  const video = useRef(null);
  const onReadRef = useRef(onRead);
  useLayoutEffect(() => { onReadRef.current = onRead; }, [onRead]);
  useEffect(() => {
    if (!open) return;
    let stream,
      timer,
      active = true;
    async function scan() {
      try {
        if (!window.BarcodeDetector || !navigator.mediaDevices?.getUserMedia)
          throw Error(t("upgrade.cameraUnsupported"));
        const detector = new window.BarcodeDetector({
          formats: ["ean_13", "ean_8", "code_128", "upc_a", "upc_e"],
        });
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        video.current.srcObject = stream;
        await video.current.play();
        async function frame() {
          if (!active) return;
          try {
            const codes = await detector.detect(video.current);
            if (codes[0]?.rawValue) {
              onReadRef.current(codes[0].rawValue);
              setOpen(false);
              return;
            }
          } catch {
            /* Frame ainda não pronto; nova tentativa local. */
          }
          timer = setTimeout(frame, 350);
        }
        frame();
      } catch (e) {
        if (active) {
          setError(e.message);
          setOpen(false);
        }
      }
    }
    scan();
    return () => {
      active = false;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [open, t]);
  return (
    <div>
      <Button
        type="button"
        secondary
        onClick={() => {
          setError("");
          setOpen(!open);
        }}
      >
        {t(open ? "upgrade.closeCamera" : "upgrade.scanBarcode")}
      </Button>
      {open && (
        <video
          ref={video}
          muted
          playsInline
          className="mt-3 max-h-64 w-full rounded-lg"
        />
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
