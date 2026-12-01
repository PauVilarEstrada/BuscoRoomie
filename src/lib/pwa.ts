/**
 * Instalación como app (PWA) en ordenador, Android, iPhone e iPad.
 * Chrome/Edge/Android ofrecen el evento beforeinstallprompt; Safari (iOS y
 * macOS) no, así que allí se muestran instrucciones.
 */
import { useEffect, useState } from "react";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());

// Plataforma Apple con Safari: "iPhone", "iPad" y "Macintosh" con pantalla táctil (iPadOS); no casa con "Android".
// https://regex101.com/?flavor=javascript&regex=iphone%7Cipad%7Cipod&flags=i&testString=Mozilla%2F5.0%20(iPhone)%0AMozilla%2F5.0%20(Linux%3B%20Android)
const IOS_UA = /iphone|ipad|ipod/i;

export function initPwa() {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    notify();
  });
  if ("serviceWorker" in navigator && import.meta.env.PROD) {
    window.addEventListener("load", () => void navigator.serviceWorker.register("/sw.js"));
  }
}

export const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

export const isIos = () => IOS_UA.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  await deferred.prompt();
  const { outcome } = await deferred.userChoice;
  deferred = null;
  notify();
  return outcome === "accepted";
}

/** Estado reactivo: ¿se puede instalar con un botón?, ¿ya está instalada?, ¿es iOS? */
export function useInstallState() {
  const [, force] = useState(0);
  useEffect(() => {
    const fn = () => force((n) => n + 1);
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, []);
  return { canPrompt: Boolean(deferred), installed: isStandalone(), ios: isIos() };
}
