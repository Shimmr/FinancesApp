// Estado global: zustand + persistencia en el servidor Nummus (ver lib/almacen-servidor.ts).

"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { almacenServidor } from "@/lib/almacen-servidor";
import type {
  AjustesAnimaciones,
  AjustesGraficas,
  AnimMeta,
  ClaveGrafica,
  ConstructorTema,
  EstadoApp,
  EstiloGrafica,
  VistaAhorro,
  VistaPresupuestos,
} from "@/lib/tipos";
import { ANIMACIONES_DEFECTO, GRAFICAS_DEFECTO } from "@/lib/tipos";
import { crearSemilla, hashMovimiento } from "@/lib/semilla";
import { normalizarClave } from "@/lib/categorias";
import { limpiarDescripcion } from "@/lib/parseo";

function fechaISOHoy(): string {
  const hoy = new Date();
  return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
}

export interface DatosMovimientoNuevo {
  fecha: string;
  monto: number;
  tipo: "ingreso" | "gasto" | "transferencia";
  descripcion: string;
  cuentaId: string;
  destinoId?: string;
  categoriaId?: string;
}

export interface FilaImportada {
  fecha: string;
  descripcion: string;
  monto: number;
  cuentaId: string;
  categoriaId?: string;
}

interface Acciones {
  // Movimientos
  agregarMovimiento(datos: DatosMovimientoNuevo): string;
  actualizarMovimiento(id: string, cambios: Partial<DatosMovimientoNuevo>): void;
  borrarMovimiento(id: string): void;
  repetirMovimiento(id: string): string | null;
  importarMovimientos(filas: FilaImportada[]): { creados: number; duplicados: number };
  // Estructura
  agregarCuenta(cuenta: { nombre: string; tipo: "efectivo" | "banco" | "tarjeta"; saldoInicial: number }): void;
  actualizarCuenta(id: string, cambios: { nombre?: string; saldoInicial?: number }): void;
  archivarCuenta(id: string, archivar: boolean): void;
  agregarCategoria(categoria: { nombre: string; tipo: "ingreso" | "gasto" | "transferencia"; color: string }): void;
  actualizarCategoria(id: string, cambios: { nombre?: string; color?: string }): void;
  // Presupuestos y metas
  fijarPresupuesto(categoriaId: string, monto: number): void;
  quitarPresupuesto(categoriaId: string): void;
  agregarAbono(metaId: string, monto: number, nota?: string): void;
  crearMeta(meta: { nombre: string; objetivo: number; fechaLimite?: string; anim: AnimMeta }): void;
  borrarMeta(metaId: string): void;
  // Hábitos
  alternarHabito(habitoId: string): void;
  fijarValorHabito(habitoId: string, valor: number): void;
  marcarDiaHabito(habitoId: string, fecha: string, valor?: number): void;
  agregarHabito(habito: Omit<EstadoApp["habitos"][number], "id">): void;
  actualizarHabito(id: string, cambios: Partial<EstadoApp["habitos"][number]>): void;
  archivarHabito(id: string, archivar: boolean): void;
  // Rutina y notas
  actualizarRutina(cambios: Partial<EstadoApp["rutina"]>): void;
  alternarBloque(fecha: string, bloqueId: string): void;
  setNotaDiaria(fecha: string, texto: string): void;
  // Ajustes
  fijarTema(temaId: string): void;
  guardarConstructorTema(custom: ConstructorTema): void;
  descartarBienvenida(): void;
  fijarAnimaciones(cambios: Partial<AjustesAnimaciones>): void;
  fijarEstiloGrafica(clave: ClaveGrafica, estilo: EstiloGrafica): void;
  /** Diseño de la sección Presupuestos. */
  fijarVistaPresupuestos(vista: VistaPresupuestos): void;
  /** Diseño de la sección Ahorro. */
  fijarVistaAhorro(vista: VistaAhorro): void;
  // Datos e IA
  reiniciarDemo(): void;
  borrarTodo(): void;
  registrarEjecucionIA(): void;
  /** Olvida las descripciones→categoría aprendidas. */
  olvidarAprendizaje(): void;
}

const nuevoId = (prefijo: string) =>
  `${prefijo}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** Cambio de estado que enseña la categoría de una descripción (si aplica). */
function aprenderCategoria(s: EstadoApp, descripcion: string, categoriaId?: string): Partial<EstadoApp> {
  if (!categoriaId) return {};
  const clave = normalizarClave(limpiarDescripcion(descripcion));
  if (!clave || s.memoriaCategorias?.[clave] === categoriaId) return {};
  return { memoriaCategorias: { ...(s.memoriaCategorias ?? {}), [clave]: categoriaId } };
}

export const useApp = create<EstadoApp & Acciones>()(
  persist(
    (set, get) => ({
      ...crearSemilla(),

      // ── Movimientos ──
      agregarMovimiento(datos) {
        const id = nuevoId("mov");
        const mov = { ...datos, id, fuente: "manual" as const };
        set((s) => ({ movimientos: [...s.movimientos, mov], ...aprenderCategoria(s, datos.descripcion, datos.categoriaId) }));
        return id;
      },
      actualizarMovimiento(id, cambios) {
        set((s) => ({
          movimientos: s.movimientos.map((m) => (m.id === id ? { ...m, ...cambios } : m)),
          ...aprenderCategoria(s, cambios.descripcion ?? s.movimientos.find((m) => m.id === id)?.descripcion ?? "", cambios.categoriaId),
        }));
      },
      borrarMovimiento(id) {
        set((s) => ({ movimientos: s.movimientos.filter((m) => m.id !== id) }));
      },
      repetirMovimiento(id) {
        const m = get().movimientos.find((x) => x.id === id);
        if (!m) return null;
        const fecha = fechaISOHoy();
        const idNuevo = nuevoId("mov");
        set((s) => ({
          movimientos: [...s.movimientos, { ...m, id: idNuevo, fecha, fuente: "manual" as const }],
        }));
        return idNuevo;
      },
      importarMovimientos(filas) {
        const existentes = new Set(
          get()
            .movimientos.filter((m) => m.hash)
            .map((m) => m.hash)
        );
        const creados: EstadoApp["movimientos"] = [];
        let duplicados = 0;
        const repetidas = new Map<string, number>(); // dos compras iguales el mismo día no son duplicado
        for (const f of filas) {
          const base = hashMovimiento(f.fecha, f.descripcion, f.monto);
          const n = repetidas.get(base) ?? 0;
          repetidas.set(base, n + 1);
          const hash = n === 0 ? base : `${base}#${n}`;
          if (existentes.has(hash)) {
            duplicados++;
            continue;
          }
          existentes.add(hash);
          creados.push({
            id: nuevoId("mov"),
            fecha: f.fecha,
            monto: Math.abs(f.monto),
            tipo: f.monto >= 0 ? "gasto" : "ingreso",
            descripcion: f.descripcion,
            cuentaId: f.cuentaId,
            categoriaId: f.categoriaId,
            fuente: "importado",
            hash,
          });
        }
        if (creados.length > 0) {
          set((s) => ({ movimientos: [...s.movimientos, ...creados] }));
        }
        return { creados: creados.length, duplicados };
      },

      // ── Estructura ──
      agregarCuenta({ nombre, tipo, saldoInicial }) {
        set((s) => ({
          cuentas: [...s.cuentas, { id: nuevoId("cue"), nombre, tipo, saldoInicial }],
        }));
      },
      actualizarCuenta(id, cambios) {
        set((s) => ({ cuentas: s.cuentas.map((c) => (c.id === id ? { ...c, ...cambios } : c)) }));
      },
      archivarCuenta(id, archivar) {
        set((s) => ({ cuentas: s.cuentas.map((c) => (c.id === id ? { ...c, archivada: archivar } : c)) }));
      },
      agregarCategoria({ nombre, tipo, color }) {
        set((s) => ({ categorias: [...s.categorias, { id: nuevoId("cat"), nombre, tipo, color }] }));
      },
      actualizarCategoria(id, cambios) {
        set((s) => ({ categorias: s.categorias.map((c) => (c.id === id ? { ...c, ...cambios } : c)) }));
      },

      // ── Presupuestos y metas ──
      fijarPresupuesto(categoriaId, monto) {
        set((s) => {
          const existe = s.presupuestos.some((p) => p.categoriaId === categoriaId);
          return {
            presupuestos: existe
              ? s.presupuestos.map((p) => (p.categoriaId === categoriaId ? { ...p, monto } : p))
              : [...s.presupuestos, { categoriaId, monto }],
          };
        });
      },
      quitarPresupuesto(categoriaId) {
        set((s) => ({ presupuestos: s.presupuestos.filter((p) => p.categoriaId !== categoriaId) }));
      },
      agregarAbono(metaId, monto, nota) {
        const fecha = fechaISOHoy();
        set((s) => ({
          metas: s.metas.map((m) =>
            m.id === metaId
              ? { ...m, abonos: [...m.abonos, { id: nuevoId("ab"), fecha, monto, nota }] }
              : m
          ),
        }));
      },
      crearMeta(meta) {
        set((s) => ({
          metas: [...s.metas, { ...meta, id: nuevoId("meta"), abonos: [] }],
        }));
      },
      borrarMeta(metaId) {
        set((s) => ({ metas: s.metas.filter((m) => m.id !== metaId) }));
      },

      // ── Hábitos ──
      alternarHabito(habitoId) {
        const fecha = fechaISOHoy();
        set((s) => {
          const log = s.habitosLogs.find((l) => l.habitoId === habitoId && l.fecha === fecha);
          if (log) return { habitosLogs: s.habitosLogs.filter((l) => l !== log) };
          return { habitosLogs: [...s.habitosLogs, { habitoId, fecha, valor: 1 }] };
        });
      },
      fijarValorHabito(habitoId, valor) {
        const fecha = fechaISOHoy();
        set((s) => {
          const resto = s.habitosLogs.filter((l) => !(l.habitoId === habitoId && l.fecha === fecha));
          if (valor <= 0) return { habitosLogs: resto };
          return { habitosLogs: [...resto, { habitoId, fecha, valor }] };
        });
      },
      marcarDiaHabito(habitoId, fecha, valor = 1) {
        set((s) => {
          const log = s.habitosLogs.find((l) => l.habitoId === habitoId && l.fecha === fecha);
          if (log) return { habitosLogs: s.habitosLogs.filter((l) => l !== log) };
          return { habitosLogs: [...s.habitosLogs, { habitoId, fecha, valor }] };
        });
      },
      agregarHabito(habito) {
        set((s) => ({ habitos: [...s.habitos, { ...habito, id: nuevoId("hab") }] }));
      },
      actualizarHabito(id, cambios) {
        set((s) => ({ habitos: s.habitos.map((h) => (h.id === id ? { ...h, ...cambios } : h)) }));
      },
      archivarHabito(id, archivar) {
        set((s) => ({ habitos: s.habitos.map((h) => (h.id === id ? { ...h, archivado: archivar } : h)) }));
      },

      // ── Rutina y notas ──
      actualizarRutina(cambios) {
        set((s) => ({ rutina: { ...s.rutina, ...cambios } }));
      },
      alternarBloque(fecha, bloqueId) {
        set((s) => {
          const actuales = s.rutinaHecha[fecha] ?? [];
          const nuevos = actuales.includes(bloqueId)
            ? actuales.filter((b) => b !== bloqueId)
            : [...actuales, bloqueId];
          return { rutinaHecha: { ...s.rutinaHecha, [fecha]: nuevos } };
        });
      },
      setNotaDiaria(fecha, texto) {
        set((s) => {
          const notas = { ...s.notasDiarias };
          if (texto.trim() === "") delete notas[fecha];
          else notas[fecha] = texto;
          return { notasDiarias: notas };
        });
      },

      // ── Ajustes ──
      fijarTema(temaId) {
        set((s) => ({ ajustes: { ...s.ajustes, temaId } }));
      },
      guardarConstructorTema(custom) {
        set((s) => ({
          ajustes: { ...s.ajustes, temaId: "personalizado", constructorCustom: custom },
        }));
      },
      descartarBienvenida() {
        set((s) => ({ ajustes: { ...s.ajustes, bienvenidaDescartada: true } }));
      },
      fijarAnimaciones(cambios) {
        set((s) => ({
          ajustes: {
            ...s.ajustes,
            animaciones: { ...(s.ajustes.animaciones ?? ANIMACIONES_DEFECTO), ...cambios },
          },
        }));
      },
      fijarEstiloGrafica(clave, estilo) {
        set((s) => ({
          ajustes: {
            ...s.ajustes,
            graficas: { ...(s.ajustes.graficas ?? GRAFICAS_DEFECTO), [clave]: estilo },
          },
        }));
      },
      fijarVistaPresupuestos(vista) {
        set((s) => ({ ajustes: { ...s.ajustes, vistaPresupuestos: vista } }));
      },
      fijarVistaAhorro(vista) {
        set((s) => ({ ajustes: { ...s.ajustes, vistaAhorro: vista } }));
      },

      // ── Datos e IA ──
      reiniciarDemo() {
        // La semilla no trae memoria de categorías ni stats de IA: se limpian aparte.
        set({ ...crearSemilla(), memoriaCategorias: {} });
      },
      borrarTodo() {
        set({
          cuentas: [],
          categorias: [],
          movimientos: [],
          presupuestos: [],
          metas: [],
          habitos: [],
          habitosLogs: [],
          rutina: { dias: [true, false, true, false, true, false, false], hora: "18:30", bloques: [], nota: "" },
          rutinaHecha: {},
          notasDiarias: {},
          memoriaCategorias: {},
          ultimaIA: undefined,
          consejosIA: 0,
        });
      },
      registrarEjecucionIA() {
        set((s) => ({
          ultimaIA: new Date().toISOString(),
          consejosIA: (s.consejosIA ?? 0) + 1,
        }));
      },
      olvidarAprendizaje() {
        set({ memoriaCategorias: {} });
      },
    }),
    {
      name: "finanzas-demo-v1",
      storage: createJSONStorage(() => almacenServidor),
      skipHydration: true, // la hidrata la pantalla de acceso, una vez iniciada la sesión
      version: 4,
      migrate: (persisted) => {
        const p = (persisted ?? {}) as Partial<EstadoApp>;
        const ajustesPrevios = p.ajustes;
        const graficasPrevias = { ...GRAFICAS_DEFECTO, ...ajustesPrevios?.graficas };
        // "radial" (anillos) se retiró: se muestra como "horizontal".
        for (const clave of Object.keys(graficasPrevias) as Array<keyof typeof graficasPrevias>) {
          if (graficasPrevias[clave] === "radial") graficasPrevias[clave] = "horizontal";
        }
        return {
          ...p,
          memoriaCategorias: p.memoriaCategorias ?? {},
          ajustes: {
            ...ajustesPrevios,
            temaId: ajustesPrevios?.temaId ?? "oceano",
            animaciones: ajustesPrevios?.animaciones ?? ANIMACIONES_DEFECTO,
            graficas: graficasPrevias,
            vistaPresupuestos: ajustesPrevios?.vistaPresupuestos ?? "lista",
            vistaAhorro: ajustesPrevios?.vistaAhorro ?? "tarjetas",
          },
        } as Partial<EstadoApp>;
      },
      partialize: (s) => {
        const copia: EstadoApp = {
          cuentas: s.cuentas,
          categorias: s.categorias,
          movimientos: s.movimientos,
          presupuestos: s.presupuestos,
          metas: s.metas,
          habitos: s.habitos,
          habitosLogs: s.habitosLogs,
          rutina: s.rutina,
          rutinaHecha: s.rutinaHecha,
          notasDiarias: s.notasDiarias,
          ajustes: s.ajustes,
          memoriaCategorias: s.memoriaCategorias,
          ultimaIA: s.ultimaIA,
          consejosIA: s.consejosIA,
        };
        return copia;
      },
    }
  )
);
