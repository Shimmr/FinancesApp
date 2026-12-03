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
}));
