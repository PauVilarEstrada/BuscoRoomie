import { tx } from "../../lib/tx";
import { useCallback, useEffect, useRef, useState } from "react";

const MAX_SECONDS = 120;
const TICK_MS = 1000;
const MIME_CANDIDATES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];

/**
 * Grabación de notas de voz con MediaRecorder.
 * La duración se guarda en una ref para que el callback final lea el valor
 * real (y no el del render en el que se creó).
 */
export function useVoiceRecorder(onRecorded: (blob: Blob, secs: number) => void) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const secsRef = useRef(0);
  const cancelled = useRef(false);
  const timer = useRef<number | null>(null);
  const callback = useRef(onRecorded);
  callback.current = onRecorded;

  const clearTimer = () => {
    if (timer.current) window.clearInterval(timer.current);
    timer.current = null;
  };

  const stop = useCallback((cancel = false) => {
    cancelled.current = cancel;
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);

  const start = useCallback(async () => {
    if (recording) return;
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MIME_CANDIDATES.find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      chunks.current = [];
      cancelled.current = false;
      secsRef.current = 0;
      rec.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        clearTimer();
        setRecording(false);
        setSeconds(0);
        if (cancelled.current || chunks.current.length === 0) return;
        callback.current(new Blob(chunks.current, { type: mime || "audio/webm" }), Math.max(1, secsRef.current));
      };
      recorder.current = rec;
      rec.start();
      setRecording(true);
      timer.current = window.setInterval(() => {
        secsRef.current += 1;
        setSeconds(secsRef.current);
        if (secsRef.current >= MAX_SECONDS) stop();
      }, TICK_MS);
    } catch {
      setError(tx("No se pudo acceder al micrófono. Revisa los permisos del navegador."));
    }
  }, [recording, stop]);

  useEffect(() => () => stop(true), [stop]);

  return { recording, seconds, error, start, stop: () => stop(false), cancel: () => stop(true), maxSeconds: MAX_SECONDS };
}
