// Estado de UI transitorio (no persistido): pestaña activa, sheet
// quick-add y vista previa del constructor de tema.

"use client";

import { create } from "zustand";
import type { ConstructorTema, TabApp } from "@/lib/tipos";

interface EstadoUI {
  tab: TabApp;
  setTab: (t: TabApp) => void;
  sheetAbierto: boolean;
  editarId: string | null;
  /** Vista previa en vivo del constructor de tema (null = sin vista previa). */
  vistaConstructor: ConstructorTema | null;
  abrirSheet: () => void;
  cerrarSheet: () => void;
  abrirEdicion: (id: string) => void;
  setVistaConstructor: (c: ConstructorTema | null) => void;
  /** Burbuja del asistente IA: abierta y pregunta pendiente de enviar. */
  burbujaAbierta: boolean;
  preguntaBurbuja: string | null;
  setBurbujaAbierta: (a: boolean) => void;
  abrirBurbuja: (pregunta?: string) => void;
  consumirPreguntaBurbuja: () => void;
}

export const useUI = create<EstadoUI>()((set) => ({
  tab: "resumen",
  setTab: (tab) => set({ tab }),
  sheetAbierto: false,
  editarId: null,
  vistaConstructor: null,
  abrirSheet: () => set({ sheetAbierto: true, editarId: null }),
  cerrarSheet: () => set({ sheetAbierto: false, editarId: null }),
  abrirEdicion: (id) => set({ sheetAbierto: true, editarId: id }),
  setVistaConstructor: (vistaConstructor) => set({ vistaConstructor }),
  burbujaAbierta: false,
  preguntaBurbuja: null,
  setBurbujaAbierta: (burbujaAbierta) => set({ burbujaAbierta }),
  abrirBurbuja: (pregunta) => set({ burbujaAbierta: true, preguntaBurbuja: pregunta ?? null }),
  consumirPreguntaBurbuja: () => set({ preguntaBurbuja: null }),
}));
