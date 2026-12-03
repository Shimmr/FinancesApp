"use client";

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, ApiError } from "@/lib/nummus";
import { configurarSync, vaciarPendientes } from "@/lib/almacen-servidor";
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
      setMensaje("No hay conexión con el servidor. Revisa que esté encendido y que Tailscale esté activo.");
      setFase("error");
    }
  }, [hidratar]);

  useEffect(() => {
    // Consulta inicial al servidor: el estado solo cambia cuando responde.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void comprobar();
  }, [comprobar]);

  // Si otro dispositivo cambió los datos, recarga lo del servidor y avisa.
  useEffect(() => {
    configurarSync({
      alConflicto: () => {
        toast({ title: "Se actualizó desde otro dispositivo", description: "Cargué la versión más reciente." });
        void useApp.persist.rehydrate();
      },
    });
    const alOcultar = () => {
      if (document.visibilityState === "hidden") void vaciarPendientes();
    };
    document.addEventListener("visibilitychange", alOcultar);
    window.addEventListener("pagehide", alOcultar);
    return () => {
      document.removeEventListener("visibilitychange", alOcultar);
      window.removeEventListener("pagehide", alOcultar);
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
      await hidratar();
    } catch (err) {
      setMensaje(err instanceof ApiError ? err.message : "No se pudo conectar con el servidor.");
    } finally {
      setEnviando(false);
    }
  }

  if (fase === "listo") return <>{children}</>;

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
            {mensaje && <p className="text-sm text-red-500">{mensaje}</p>}
            <Button type="submit" className="w-full" disabled={enviando}>
              {fase === "crear" ? "Crear y entrar" : "Entrar"}
            </Button>
          </form>
        )}
      </div>
    </main>
  );
}
