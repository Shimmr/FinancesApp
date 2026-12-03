// Mini store compartido para el lapso activo (Hoy/Semana/Mes/…).

"use client";

import { create } from "zustand";
import type { Lapso } from "@/lib/tipos";

interface EstadoLapso {
  lapso: Lapso;
  setLapso: (l: Lapso) => void;
}

export const useLapsoUI = create<EstadoLapso>()((set) => ({
  lapso: "mes",
  setLapso: (lapso) => set({ lapso }),
}));
