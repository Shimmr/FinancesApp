"use client";

import { useEffect } from "react";

/** Registra el service worker (solo en producción y con HTTPS) para que la app abra sin servidor. */
export function RegistrarSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register("/sw.js").catch(() => {
      /* sin service worker la app sigue funcionando, solo que no abre sin servidor */
    });
  }, []);
  return null;
}
