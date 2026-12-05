"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { CloudOff, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, ApiError } from "@/lib/nummus";
import {
  configurarSync,
  haySincronizacionPrevia,
  sincronizarAhora,
  vaciarPendientes,
  type EstadoSync,
} from "@/lib/almacen-servidor";
import { useApp } from "@/store/app";
import { toast } from "@/hooks/use-toast";

interface EstadoAuth {
  configured: boolean;
  authenticated: boolean;
}

type Fase = "cargando" | "inicio" | "crear" | "error" | "listo";

export function PuertaSesion({ children }: { children: ReactNode }) {
  const [fase, setFase] = useState<Fase>("cargando");
  const [mensaje, setMensaje] = useState("");
  const [usuario, setUsuario] = useState("");
  const [clave, setClave] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [sync, setSync] = useState<EstadoSync>("guardado");
  const ultimaVuelta = useRef(0);

  const hidratar = useCallback(async () => {
    try {
      await useApp.persist.rehydrate();
      setFase("listo");
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setFase("inicio");
      else {
        setMensaje("No se pudo cargar tu información del servidor.");
        setFase("error");
      }
    }
  }, []);

  const comprobar = useCallback(async () => {
    try {
      const estado = await api<EstadoAuth>("/auth/state");
      if (!estado.configured) setFase("crear");
      else if (!estado.authenticated) setFase("inicio");
      else await hidratar();
    } catch {
      // Servidor inalcanzable: si este dispositivo ya se sincronizó antes, se abre con su copia local.
      if (haySincronizacionPrevia() && window.localStorage.getItem("finanzas-demo-v1")) await hidratar();
      else {
        setMensaje("No hay conexión con el servidor. Revisa que esté encendido y que Tailscale esté activo.");
        setFase("error");
      }
    }
  }, [hidratar]);

  useEffect(() => {
    // Consulta inicial al servidor: el estado solo cambia cuando responde.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void comprobar();
  }, [comprobar]);

  useEffect(() => {
    configurarSync({
      aplicar: (estado) => useApp.setState(estado),
      alEstado: (e) => {
        setSync(e);
        if (e === "sesion") {
          setMensaje("Tu sesión expiró. Tus cambios están guardados en este dispositivo y se enviarán al iniciar sesión.");
          setFase("inicio");
        }
      },
      alFusion: () => toast({ title: "Sincronizado", description: "Se unieron los cambios de tus otros dispositivos." }),
    });
    const alCambiarVisibilidad = () => {
      if (document.visibilityState === "hidden") void vaciarPendientes();
      else if (Date.now() - ultimaVuelta.current > 5000) {
        ultimaVuelta.current = Date.now();
        void sincronizarAhora(); // al volver a la app, trae lo que cambió en otro dispositivo
      }
    };
    const alVolverRed = () => void sincronizarAhora();
    document.addEventListener("visibilitychange", alCambiarVisibilidad);
    window.addEventListener("pagehide", alCambiarVisibilidad);
    window.addEventListener("online", alVolverRed);
    return () => {
      document.removeEventListener("visibilitychange", alCambiarVisibilidad);
      window.removeEventListener("pagehide", alCambiarVisibilidad);
      window.removeEventListener("online", alVolverRed);
    };
  }, []);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setMensaje("");
    try {
      if (fase === "crear") await api("/auth/setup", { method: "POST", body: { username: usuario, password: clave } });
      else await api("/auth/login", { method: "POST", body: { username: usuario, password: clave } });
      setClave("");
      setSync("guardado");
      await hidratar();
    } catch (err) {
      setMensaje(err instanceof ApiError ? err.message : "No se pudo conectar con el servidor.");
    } finally {
      setEnviando(false);
    }
  }

  if (fase === "listo") {
    return (
      <>
        {children}
        {(sync === "sin-conexion" || sync === "sincronizando") && (
          <div
            role="status"
            className="fixed bottom-20 left-3 z-50 flex max-w-[calc(100vw-1.5rem)] items-center gap-2 rounded-full border border-[color:var(--f-borde)] bg-[color:var(--f-fondo-embed)] px-3 py-2 text-xs font-semibold text-[var(--f-tinta2)] shadow-lg md:bottom-4"
          >
            {sync === "sin-conexion" ? <CloudOff className="size-4 shrink-0" /> : <RefreshCw className="size-4 shrink-0 animate-spin" />}
            {sync === "sin-conexion" ? "Sin conexión · tus cambios se guardan aquí y se enviarán al reconectar" : "Sincronizando…"}
          </div>
        )}
      </>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-4">
        {fase === "cargando" && <p className="text-center text-sm opacity-70">Conectando…</p>}
        {fase === "error" && (
          <div className="space-y-3 text-center">
            <p className="text-sm">{mensaje}</p>
            <Button
              onClick={() => {
                setFase("cargando");
                void comprobar();
              }}
            >
              Reintentar
            </Button>
          </div>
        )}
        {(fase === "inicio" || fase === "crear") && (
          <form onSubmit={enviar} className="space-y-3">
            <h1 className="text-xl font-semibold">{fase === "crear" ? "Crear tu cuenta" : "Iniciar sesión"}</h1>
            {mensaje && fase === "inicio" && <p className="text-sm opacity-80">{mensaje}</p>}
            <Input
              placeholder="Usuario"
              autoComplete="username"
              autoCapitalize="none"
              value={usuario}
              onChange={(e) => setUsuario(e.target.value)}
              required
            />
            <Input
              type="password"
              placeholder={fase === "crear" ? "Contraseña (mínimo 8 caracteres)" : "Contraseña"}
              autoComplete={fase === "crear" ? "new-password" : "current-password"}
              value={clave}
              onChange={(e) => setClave(e.target.value)}
              minLength={fase === "crear" ? 8 : undefined}
              required
            />
            <Button type="submit" className="w-full" disabled={enviando}>
              {fase === "crear" ? "Crear y entrar" : "Entrar"}
            </Button>
          </form>
        )}
      </div>
    </main>
  );
}
