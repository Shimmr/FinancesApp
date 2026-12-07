// Estado de UI transitorio (no persistido): pestaña activa, sheet
// quick-add y vista previa del constructor de tema.

"use client";

import { create } from "zustand";
import type { ConstructorTema, TabApp } from "@/lib/tipos";

interface EstadoUI {
  tab: TabApp;
  setTab: (t: TabApp) => void;
  /** Cuenta por la que se filtra Movimientos («todas» = sin filtro). */
  filtroCuenta: string;
  setFiltroCuenta: (id: string) => void;
  /** Va a Movimientos mostrando solo esa cuenta. */
  verCuenta: (id: string) => void;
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
  // Al salir de Movimientos se quita el filtro por cuenta para no dejarlo puesto sin que se note.
  setTab: (tab) => set((s) => ({ tab, filtroCuenta: tab === "movimientos" ? s.filtroCuenta : "todas" })),
  filtroCuenta: "todas",
  setFiltroCuenta: (filtroCuenta) => set({ filtroCuenta }),
  verCuenta: (id) => set({ filtroCuenta: id, tab: "movimientos" }),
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
