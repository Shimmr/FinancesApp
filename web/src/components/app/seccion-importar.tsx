// Sección Importar: carga CSV real + extracto de ejemplo, parser propio
// en cliente, mapeo de columnas, vista previa y dedupe.

"use client";

import { useMemo, useRef, useState } from "react";
import { FileSpreadsheet, FileUp, RotateCcw, Upload } from "lucide-react";
import { useApp } from "@/store/app";
import { useToast } from "@/hooks/use-toast";
import { autocategorizar } from "@/lib/reglas";
import { extractoEjemploCSV } from "@/lib/semilla";
import { fechaCorta, fmtCOP } from "@/lib/formato";
import { Chip, GlassCard, TituloSeccion, Vacio } from "./ui-compartido";
import { cn } from "@/lib/utils";

interface FilaCruda {
  fecha: string;
  descripcion: string;
  monto: number;
  incluir: boolean;
  categoriaId: string;
}

interface TablaCSV {
  columnas: string[];
  filas: string[][];
}

// ── Parser propio ───────────────────────────────────────────────────

function detectarSeparador(linea: string): string {
  const cuentas: Array<[string, number]> = [
    [";", (linea.match(/;/g) ?? []).length],
    ["\t", (linea.match(/\t/g) ?? []).length],
    [",", (linea.match(/,/g) ?? []).length],
  ];
  cuentas.sort((a, b) => b[1] - a[1]);
  return cuentas[0][1] > 0 ? cuentas[0][0] : ";";
}

function parsearFecha(v: string): string | null {
  const s = v.trim();
  let m = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/);
  if (m) {
    const dia = m[1].padStart(2, "0");
    const mes = m[2].padStart(2, "0");
    const anio = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${anio}-${mes}-${dia}`;
  }
  m = s.match(/^(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})$/);
  if (m) {
    return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  }
  return null;
}

function parsearMonto(v: string): number | null {
  let s = v.trim().replace(/[^\d.,\-()]/g, "");
  if (!s) return null;
  let negativo = false;
  if (s.startsWith("(") && s.endsWith(")")) {
    negativo = true;
    s = s.slice(1, -1);
  }
  // «1.234.567,89» → 1234567.89 · «1,234.56» → 1234.56
  if (s.includes(",") && s.includes(".")) {
    if (s.lastIndexOf(",") > s.lastIndexOf(".")) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(/,/g, "");
  } else if (s.includes(",")) {
    s = s.replace(/\./g, "").replace(",", ".");
  }
  const n = parseFloat(s);
  if (Number.isNaN(n)) return null;
  return negativo ? -Math.abs(n) : n;
}

function parsearCSV(texto: string): TablaCSV {
  const lineas = texto.split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lineas.length === 0) return { columnas: [], filas: [] };
  const sep = detectarSeparador(lineas[0]);
  const filasCrudas = lineas.map((l) => l.split(sep).map((c) => c.trim().replace(/^"|"$/g, "")));
  const primera = filasCrudas[0];
  const pareceCabecera = primera.some((c) => /[a-záéíóúñ]{3,}/i.test(c) && !parsearMonto(c));
  if (pareceCabecera) {
    return { columnas: primera, filas: filasCrudas.slice(1) };
  }
  const n = primera.length;
  return { columnas: Array.from({ length: n }, (_, i) => `Columna ${i + 1}`), filas: filasCrudas };
}

function adivinarColumnas(tabla: TablaCSV): { fecha: number; descripcion: number; monto: number } {
  const guess = (re: RegExp, exclude?: number[]) => {
    const idx = tabla.columnas.findIndex((c, i) => re.test(c.toLowerCase()) && !(exclude ?? []).includes(i));
    return idx;
  };
  let fecha = guess(/fecha|date|día|dia/);
  let monto = guess(/valor|monto|importe|amount|saldo|cantidad/);
  let descripcion = guess(/desc|concepto|detalle|narrativa|referencia|observ/);
  if (fecha < 0) {
    // Heurística: la primera columna parseable como fecha.
    fecha = tabla.filas[0]?.findIndex((c) => parsearFecha(c) != null) ?? -1;
    if (fecha < 0) fecha = 0;
  }
  if (monto < 0) {
    monto = tabla.filas[0]?.findIndex((c, i) => i !== fecha && parsearMonto(c) != null) ?? -1;
    if (monto < 0) monto = Math.min(1, tabla.columnas.length - 1);
  }
  if (descripcion < 0) {
    descripcion = tabla.columnas.findIndex((_, i) => i !== fecha && i !== monto);
    if (descripcion < 0) descripcion = 0;
  }
  return { fecha, descripcion, monto };
}

// ── Sección ─────────────────────────────────────────────────────────

export function SeccionImportar() {
  const cuentas = useApp((s) => s.cuentas);
  const categorias = useApp((s) => s.categorias);
  const importarMovimientos = useApp((s) => s.importarMovimientos);
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);

  const [tabla, setTabla] = useState<TablaCSV | null>(null);
  const [nombreArchivo, setNombreArchivo] = useState("");
  const [mapa, setMapa] = useState({ fecha: 0, descripcion: 1, monto: 2 });
  const [invertir, setInvertir] = useState(false);
  const [filas, setFilas] = useState<FilaCruda[]>([]);
  const [cuentaId, setCuentaId] = useState("");

  const activas = useMemo(() => cuentas.filter((c) => !c.archivada), [cuentas]);
  const catsGasto = useMemo(() => categorias.filter((c) => c.tipo !== "ingreso"), [categorias]);

  function cargarTexto(texto: string, nombre: string) {
    const t = parsearCSV(texto);
    if (t.filas.length === 0) {
      toast({ title: "No pude leer el archivo", description: "Revisa que sea un CSV con filas." });
      return;
    }
    setTabla(t);
    setNombreArchivo(nombre);
    const m = adivinarColumnas(t);
    setMapa(m);
    setCuentaId(activas[0]?.id ?? "");
    recalcularFilas(t, m, false);
    toast({ title: "Archivo leído", description: `${t.filas.length} filas · ${nombre}` });
  }

  function recalcularFilas(t: TablaCSV, m: typeof mapa, inv: boolean) {
    const nuevas: FilaCruda[] = [];
    for (const fila of t.filas) {
      const fecha = parsearFecha(fila[m.fecha] ?? "") ?? "";
      const descripcion = (fila[m.descripcion] ?? "").trim();
      const bruto = parsearMonto(fila[m.monto] ?? "");
      if (!fecha || !descripcion || bruto == null) continue;
      const monto = inv ? -bruto : bruto;
      const sugerida = autocategorizar(descripcion);
      const cat = categorias.find((c) => c.nombre === sugerida);
      nuevas.push({ fecha, descripcion, monto, incluir: true, categoriaId: monto >= 0 ? (cat?.id ?? "") : "" });
    }
    setFilas(nuevas);
  }

  function cambiarMapa(cambios: Partial<typeof mapa>) {
    if (!tabla) return;
    const m = { ...mapa, ...cambios };
    setMapa(m);
    recalcularFilas(tabla, m, invertir);
  }

  function cambiarInvertir() {
    if (!tabla) return;
    const inv = !invertir;
    setInvertir(inv);
    recalcularFilas(tabla, mapa, inv);
  }

  function guardar() {
    const incluir = filas.filter((f) => f.incluir);
    if (incluir.length === 0) {
      toast({ title: "Nada seleccionado", description: "Marca al menos una fila para importar." });
      return;
    }
    const destino = cuentaId || activas[0]?.id;
    if (!destino) {
      toast({ title: "Sin cuenta destino", description: "Crea una cuenta en Ajustes → Cuentas." });
      return;
    }
    const res = importarMovimientos(
      incluir.map((f) => ({
        fecha: f.fecha,
        descripcion: f.descripcion,
        monto: f.monto,
        cuentaId: destino,
        categoriaId: f.categoriaId || undefined,
      }))
    );
    toast({
      title: `Importados ${res.creados} · ignorados ${res.duplicados} duplicados`,
      description: res.creados > 0 ? "Ya los ves en Movimientos con la etiqueta «importado»." : "Todas las filas ya existían.",
    });
    reiniciar();
  }

  function reiniciar() {
    setTabla(null);
    setFilas([]);
    setNombreArchivo("");
    setInvertir(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  const preview = filas.slice(0, 20);
  const totalIncluidas = filas.filter((f) => f.incluir).length;

  return (
    <div className="flex flex-col gap-4">
      <TituloSeccion derecha={<span className="text-xs font-semibold text-[var(--f-tinta2)]">CSV bancario</span>}>
        Importar
      </TituloSeccion>

      {!tabla ? (
        <GlassCard className="flex flex-col gap-4">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex min-h-40 w-full flex-col items-center justify-center gap-3 rounded-[var(--f-radio)] border-2 border-dashed border-[color:var(--f-borde)] p-6 transition-colors hover:border-[color:var(--f-acento)]"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-full" style={{ background: "var(--f-fondo-embed)", color: "var(--f-acento)" }}>
              <FileUp className="h-7 w-7" aria-hidden />
            </span>
            <span className="text-center">
              <span className="block text-sm font-bold text-[var(--f-tinta)]">Suelta o elige tu extracto CSV</span>
              <span className="block text-xs text-[var(--f-tinta2)]">Detecto el separador, las fechas y los montos colombianos (1.234.567,89)</span>
            </span>
          </button>
          <input
            ref={inputRef}
            type="file"
            accept=".csv,text/csv,text/plain"
            className="sr-only"
            aria-label="Archivo CSV"
            onChange={async (e) => {
              const archivo = e.target.files?.[0];
              if (!archivo) return;
              const texto = await archivo.text();
              cargarTexto(texto, archivo.name);
            }}
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => cargarTexto(extractoEjemploCSV(), "extracto-ejemplo.csv")}
              className="flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-bold text-[#05141c]"
              style={{ background: "var(--f-acento)" }}
            >
              <Upload className="h-4 w-4" aria-hidden /> Probar con extracto de ejemplo
            </button>
            <span
              className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-full border border-[color:var(--f-borde)] px-3 py-1.5 text-xs font-bold text-[var(--f-tinta2)] opacity-60"
              title="disponible en la app real"
              aria-label="XLSX disponible en la app real"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden /> XLSX · disponible en la app real
            </span>
          </div>
        </GlassCard>
      ) : (
        <>
          <GlassCard className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-sm font-bold text-[var(--f-tinta)]">
                <FileSpreadsheet className="h-4 w-4 text-[color:var(--f-acento)]" aria-hidden />
                {nombreArchivo}
              </p>
              <button
                type="button"
                onClick={reiniciar}
                className="flex min-h-11 items-center gap-1.5 rounded-full border border-[color:var(--f-borde)] px-3 text-xs font-bold text-[var(--f-tinta2)] hover:text-[var(--f-tinta)]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Empezar de nuevo
              </button>
            </div>

            {/* Mapeo de columnas */}
            <div className="grid gap-3 sm:grid-cols-3">
              {(
                [
                  ["Fecha", "fecha"],
                  ["Descripción", "descripcion"],
                  ["Monto", "monto"],
                ] as const
              ).map(([etiqueta, campo]) => (
                <label key={campo} className="flex flex-col gap-1 text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">
                  {etiqueta}
                  <select
                    value={mapa[campo]}
                    onChange={(e) => cambiarMapa({ [campo]: Number(e.target.value) })}
                    className="min-h-11 rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[color:var(--f-fondo-embed)] px-2 text-sm font-semibold normal-case text-[var(--f-tinta)] focus:border-[color:var(--f-acento)] focus:outline-none"
                  >
                    {tabla.columnas.map((c, i) => (
                      <option key={i} value={i}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Chip activo={invertir} onClick={cambiarInvertir} title="Cambia créditos por débitos según tu banco">
                Invertir signo
              </Chip>
              <label className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">
                Cuenta destino
                <select
                  value={cuentaId}
                  onChange={(e) => setCuentaId(e.target.value)}
                  className="min-h-11 rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[color:var(--f-fondo-embed)] px-2 text-sm font-semibold normal-case text-[var(--f-tinta)] focus:border-[color:var(--f-acento)] focus:outline-none"
                >
                  {activas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </GlassCard>

          {/* Vista previa */}
          {filas.length === 0 ? (
            <Vacio
              titulo="Ninguna fila válida"
              texto="No pude interpretar las columnas. Ajusta el mapeo de arriba (fecha, descripción y monto)."
              icono={<FileUp className="h-7 w-7" aria-hidden />}
            />
          ) : (
            <GlassCard className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-[var(--f-tinta)]">
                  Vista previa <span className="font-normal text-[var(--f-tinta2)]">· {totalIncluidas} de {filas.length} filas</span>
                </p>
                <button
                  type="button"
                  onClick={() => setFilas(fs => fs.map((f) => ({ ...f, incluir: true })))}
                  className="min-h-11 text-xs font-bold text-[color:var(--f-acento)]"
                >
                  Marcar todas
                </button>
              </div>
              <div className="scrollbar-fina flex max-h-96 flex-col gap-1 overflow-y-auto pr-1">
                {preview.map((f, i) => {
                  const cat = catsGasto.find((c) => c.id === f.categoriaId);
                  return (
                    <div key={i} className="flex items-center gap-2 rounded-[calc(var(--f-radio)*0.75)] px-1 py-1 hover:bg-[color:var(--f-fondo-embed)]">
                      <input
                        type="checkbox"
                        checked={f.incluir}
                        onChange={() => setFilas(fs => fs.map((x, j) => (j === i ? { ...x, incluir: !x.incluir } : x)))}
                        aria-label={`Incluir ${f.descripcion}`}
                        className="h-5 w-5 shrink-0 accent-[color:var(--f-acento)]"
                      />
                      <span className="w-20 shrink-0 text-xs text-[var(--f-tinta2)]">{fechaCorta(f.fecha)}</span>
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--f-tinta)]">{f.descripcion}</span>
                      <span
                        className={cn("cifras shrink-0 text-sm font-bold", f.monto >= 0 ? "text-[color:var(--f-gasto)]" : "text-[color:var(--f-ingreso)]")}
                      >
                        {f.monto >= 0 ? "" : "+"}
                        {fmtCOP(Math.abs(f.monto))}
                      </span>
                      <select
                        value={f.categoriaId}
                        onChange={(e) => setFilas(fs => fs.map((x, j) => (j === i ? { ...x, categoriaId: e.target.value } : x)))}
                        aria-label={`Categoría de ${f.descripcion}`}
                        className="max-w-36 shrink-0 rounded-[calc(var(--f-radio)*0.5)] border border-[color:var(--f-borde)] bg-[color:var(--f-fondo-embed)] px-1.5 py-1.5 text-xs font-semibold text-[var(--f-tinta)] focus:border-[color:var(--f-acento)] focus:outline-none"
                      >
                        <option value="">Sin categoría</option>
                        {f.monto >= 0 ? (
                          catsGasto.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.nombre}
                            </option>
                          ))
                        ) : (
                          categorias
                            .filter((c) => c.tipo === "ingreso")
                            .map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.nombre}
                              </option>
                            ))
                        )}
                      </select>
                      {cat && <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: cat.color }} aria-hidden />}
                    </div>
                  );
                })}
                {filas.length > 20 && (
                  <p className="pt-2 text-center text-xs text-[var(--f-tinta2)]">Mostrando las primeras 20 de {filas.length} filas</p>
                )}
              </div>
              <button
                type="button"
                onClick={guardar}
                className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-bold text-[#05141c]"
                style={{ background: "var(--f-acento)", boxShadow: "0 6px 24px -8px var(--f-acento)" }}
              >
                <Upload className="h-4 w-4" aria-hidden /> Guardar {totalIncluidas} movimientos
              </button>
              <p className="-mt-1 text-center text-xs text-[var(--f-tinta2)]">
                Duplico nada: si fecha + descripción + monto ya existen, se ignora.
              </p>
            </GlassCard>
          )}
        </>
      )}
    </div>
  );
}
