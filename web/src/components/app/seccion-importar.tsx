// Sección Importar: el servidor lee el extracto (CSV, Excel o PDF); aquí se ajustan las columnas,
// se revisa la vista previa y se guardan los movimientos sin duplicar.

"use client";

import { useMemo, useRef, useState } from "react";
import { FileSpreadsheet, FileUp, RotateCcw, Upload } from "lucide-react";
import { useApp } from "@/store/app";
import { useToast } from "@/hooks/use-toast";
import { autocategorizar } from "@/lib/reglas";
import { extractoEjemploCSV } from "@/lib/semilla";
import { fechaCorta, fmtCOP } from "@/lib/formato";
import { api, ApiError } from "@/lib/nummus";
import { Chip, GlassCard, TituloSeccion, Vacio } from "./ui-compartido";
import { cn } from "@/lib/utils";
import { cuentasElegibles } from "@/lib/prestamos";

/** Convención de la pantalla: monto positivo = gasto, negativo = ingreso. */
interface FilaCruda {
  fecha: string;
  descripcion: string;
  monto: number;
  incluir: boolean;
  categoriaId: string;
}

interface Lectura {
  headers: string[];
  mapping: { date: number | null; desc: number | null; amount: number | null; debit: number | null; credit: number | null };
  mode: string;
  rows: { date: string; amount: number; description: string }[];
  skipped: number;
  warnings: string[];
}

type Ajustes = Partial<Record<"col_date" | "col_desc" | "col_amount", number>> & { date_order?: "dmy" | "mdy" };

const CAMPOS_COLUMNA = [
  ["Fecha", "col_date", "date"],
  ["Descripción", "col_desc", "desc"],
  ["Monto", "col_amount", "amount"],
] as const;

export function SeccionImportar() {
  const cuentas = useApp((s) => s.cuentas);
  const categorias = useApp((s) => s.categorias);
  const importarMovimientos = useApp((s) => s.importarMovimientos);
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);

  const [archivo, setArchivo] = useState<File | null>(null);
  const [lectura, setLectura] = useState<Lectura | null>(null);
  const [ajustes, setAjustes] = useState<Ajustes>({});
  const [invertir, setInvertir] = useState(false);
  const [filas, setFilas] = useState<FilaCruda[]>([]);
  const [cuentaId, setCuentaId] = useState("");
  const [clave, setClave] = useState("");
  const [pideClave, setPideClave] = useState(false);
  const [cargando, setCargando] = useState(false);

  const activas = useMemo(() => cuentasElegibles(cuentas), [cuentas]);
  const catsGasto = useMemo(() => categorias.filter((c) => c.tipo !== "ingreso"), [categorias]);

  function construirFilas(rows: Lectura["rows"], invertido: boolean): FilaCruda[] {
    return rows.map((r) => {
      const monto = invertido ? r.amount : -r.amount; // el servidor usa gasto negativo
      const sugerida = autocategorizar(r.description);
      const cat = categorias.find((c) => c.nombre === sugerida);
      const encaja = cat && (monto >= 0) === (cat.tipo !== "ingreso");
      return { fecha: r.date, descripcion: r.description, monto, incluir: true, categoriaId: encaja ? cat.id : "" };
    });
  }

  async function leer(arch: File, nuevos: Ajustes = ajustes, claveUsada: string = clave) {
    const datos = new FormData();
    datos.append("file", arch);
    for (const [k, v] of Object.entries(nuevos)) if (v !== undefined) datos.append(k, String(v));
    if (claveUsada) datos.append("password", claveUsada);
    setCargando(true);
    try {
      const r = await api<Lectura>("/import/parse", { method: "POST", body: datos });
      setArchivo(arch);
      setAjustes(nuevos);
      setLectura(r);
      setPideClave(false);
      setFilas(construirFilas(r.rows, invertir));
      setCuentaId((previa) => previa || activas[0]?.id || "");
      toast({ title: "Archivo leído", description: `${r.rows.length} movimientos · ${arch.name}` });
      for (const aviso of r.warnings) toast({ title: "Revisa esto", description: aviso });
    } catch (e) {
      const mensaje = e instanceof ApiError ? e.message : "No pude conectar con el servidor.";
      if (/contraseña/i.test(mensaje)) {
        setArchivo(arch);
        setPideClave(true);
      }
      toast({ title: "No pude leer el archivo", description: mensaje });
    } finally {
      setCargando(false);
    }
  }

  function cambiarAjuste(cambio: Ajustes) {
    if (archivo) void leer(archivo, { ...ajustes, ...cambio });
  }

  function cambiarInvertir() {
    const inv = !invertir;
    setInvertir(inv);
    if (lectura) setFilas(construirFilas(lectura.rows, inv));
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
    setArchivo(null);
    setLectura(null);
    setAjustes({});
    setFilas([]);
    setInvertir(false);
    setClave("");
    setPideClave(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  const preview = filas.slice(0, 20);
  const totalIncluidas = filas.filter((f) => f.incluir).length;

  return (
    <div className="flex flex-col gap-4">
      <TituloSeccion derecha={<span className="text-xs font-semibold text-[var(--f-tinta2)]">CSV · Excel · PDF</span>}>
        Importar
      </TituloSeccion>

      {!lectura ? (
        <GlassCard className="flex flex-col gap-4">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={cargando}
            className="flex min-h-40 w-full flex-col items-center justify-center gap-3 rounded-[var(--f-radio)] border-2 border-dashed border-[color:var(--f-borde)] p-6 transition-colors hover:border-[color:var(--f-acento)]"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-full" style={{ background: "var(--f-fondo-embed)", color: "var(--f-acento)" }}>
              <FileUp className="h-7 w-7" aria-hidden />
            </span>
            <span className="text-center">
              <span className="block text-sm font-bold text-[var(--f-tinta)]">Suelta o elige tu extracto</span>
              <span className="block text-xs text-[var(--f-tinta2)]">CSV, Excel (.xlsx) o PDF · detecto separador, fechas y montos colombianos (1.234.567,89)</span>
            </span>
          </button>
          <input
            ref={inputRef}
            type="file"
            accept=".csv,.tsv,.txt,.xlsx,.xlsm,.pdf,text/csv,text/plain,application/pdf"
            className="sr-only"
            aria-label="Archivo del extracto"
            onChange={(e) => {
              const elegido = e.target.files?.[0];
              if (elegido) void leer(elegido, {});
            }}
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void leer(new File([extractoEjemploCSV()], "extracto-ejemplo.csv", { type: "text/csv" }), {})}
              className="flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-bold text-[#05141c]"
              style={{ background: "var(--f-acento)" }}
            >
              <Upload className="h-4 w-4" aria-hidden /> Probar con extracto de ejemplo
            </button>
            {cargando && <span className="text-xs font-semibold text-[var(--f-tinta2)]">Leyendo…</span>}
          </div>
          {pideClave && archivo && (
            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void leer(archivo, ajustes, clave);
              }}
            >
              <input
                type="password"
                value={clave}
                onChange={(e) => setClave(e.target.value)}
                placeholder="Contraseña del PDF"
                aria-label="Contraseña del PDF"
                className="min-h-11 flex-1 rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[color:var(--f-fondo-embed)] px-3 text-sm text-[var(--f-tinta)] focus:border-[color:var(--f-acento)] focus:outline-none"
              />
              <button type="submit" className="min-h-11 rounded-full px-4 text-sm font-bold text-[#05141c]" style={{ background: "var(--f-acento)" }}>
                Leer PDF
              </button>
            </form>
          )}
        </GlassCard>
      ) : (
        <>
          <GlassCard className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-sm font-bold text-[var(--f-tinta)]">
                <FileSpreadsheet className="h-4 w-4 text-[color:var(--f-acento)]" aria-hidden />
                {archivo?.name}
              </p>
              <button
                type="button"
                onClick={reiniciar}
                className="flex min-h-11 items-center gap-1.5 rounded-full border border-[color:var(--f-borde)] px-3 text-xs font-bold text-[var(--f-tinta2)] hover:text-[var(--f-tinta)]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Empezar de nuevo
              </button>
            </div>

            {/* Ajuste de columnas (solo CSV/Excel; el PDF no tiene columnas) */}
            {lectura.headers.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-3">
                {CAMPOS_COLUMNA.map(([etiqueta, campo, clave2]) => (
                  <label key={campo} className="flex flex-col gap-1 text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">
                    {etiqueta}
                    <select
                      value={lectura.mapping[clave2] ?? -1}
                      disabled={cargando}
                      onChange={(e) => cambiarAjuste({ [campo]: Number(e.target.value) })}
                      className="min-h-11 rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[color:var(--f-fondo-embed)] px-2 text-sm font-semibold normal-case text-[var(--f-tinta)] focus:border-[color:var(--f-acento)] focus:outline-none"
                    >
                      {lectura.mapping[clave2] == null && <option value={-1}>—</option>}
                      {lectura.headers.map((c, i) => (
                        <option key={i} value={i}>
                          {c || `Columna ${i + 1}`}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <Chip activo={invertir} onClick={cambiarInvertir} title="Cambia créditos por débitos según tu banco">
                Invertir signo
              </Chip>
              {lectura.mode !== "pdf" && (
                <Chip
                  activo={ajustes.date_order === "mdy"}
                  onClick={() => cambiarAjuste({ date_order: ajustes.date_order === "mdy" ? "dmy" : "mdy" })}
                  title="Actívalo si tus fechas vienen como mes/día/año"
                >
                  Fecha mes/día
                </Chip>
              )}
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
              texto="No encontré movimientos. Prueba con otras columnas o con el orden de fecha."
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
