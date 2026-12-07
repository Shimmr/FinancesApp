// Sección Préstamos: lo que le has prestado a otras personas. Cada préstamo sale de una cuenta hacia
// «Préstamos por cobrar» (como una transferencia: no es gasto, pero sigue contando en tu patrimonio) y
// cada cobro hace el camino inverso. El interés pactado solo cuenta como ingreso cuando se cobra.

"use client";

import { useMemo, useState, type ReactNode } from "react";
import { differenceInCalendarDays, parseISO } from "date-fns";
import { ChevronDown, HandCoins, Handshake, Pencil, Plus, Trash2, Undo2 } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { useToast } from "@/hooks/use-toast";
import { useApp } from "@/store/app";
import { fechaCorta, fmtCOP, fmtMiles, isoHoy } from "@/lib/formato";
import {
  agruparPorPersona,
  cuentasElegibles,
  sugerirReparto,
  totalesPrestamos,
  type PrestamoConEstado,
  type ResumenPersona,
} from "@/lib/prestamos";
import { BotonAcento, Chip, GlassCard, TituloSeccion, Vacio } from "./ui-compartido";
import { cn } from "@/lib/utils";

const CLASE_CAMPO =
  "min-h-11 w-full rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] bg-[var(--f-fondo-embed)] px-3.5 text-sm text-[var(--f-tinta)] placeholder:text-[color:var(--f-tinta2)]/60 focus:border-[color:var(--f-acento)] focus:outline-none";
const CLASE_SHEET =
  "scrollbar-fina flex max-h-[92dvh] flex-col gap-0 overflow-y-auto border-[color:var(--f-borde)] bg-[var(--f-bg2)] text-[var(--f-tinta)] sm:max-w-sm";

const soloDigitos = (t: string) => t.replace(/[^\d]/g, "");
const aNumero = (t: string) => Number(soloDigitos(t)) || 0;

function Campo({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">{etiqueta}</span>
      {children}
    </div>
  );
}

function CampoMonto({ valor, onChange, etiqueta, autoFocus }: { valor: string; onChange: (t: string) => void; etiqueta: string; autoFocus?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <span className="fuente-titulo text-2xl font-bold text-[color:var(--f-acento)]">$</span>
      <input
        autoFocus={autoFocus}
        inputMode="numeric"
        value={valor ? fmtMiles(Number(valor)) : ""}
        onChange={(e) => onChange(soloDigitos(e.target.value))}
        placeholder="0"
        aria-label={etiqueta}
        className="cifras fuente-titulo min-h-11 w-full border-b-2 border-[color:var(--f-borde)] bg-transparent px-1 text-2xl font-bold focus:border-[color:var(--f-acento)] focus:outline-none"
      />
    </div>
  );
}

function Insignia({ children, tono }: { children: ReactNode; tono: "alerta" | "ok" | "neutro" }) {
  const color = tono === "alerta" ? "var(--f-gasto)" : tono === "ok" ? "var(--f-ingreso)" : "var(--f-tinta2)";
  return (
    <span
      className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold"
      style={{ color, background: `color-mix(in srgb, ${color} 14%, transparent)` }}
    >
      {children}
    </span>
  );
}

function textoLimite(limite: string, hoy: string): { texto: string; tono: "alerta" | "ok" | "neutro" } {
  const dias = differenceInCalendarDays(parseISO(limite), parseISO(hoy));
  if (dias < 0) return { texto: `Vencido hace ${-dias} ${-dias === 1 ? "día" : "días"}`, tono: "alerta" };
  if (dias === 0) return { texto: "Vence hoy", tono: "alerta" };
  if (dias <= 7) return { texto: `Vence en ${dias} ${dias === 1 ? "día" : "días"}`, tono: "alerta" };
  return { texto: `Vence ${fechaCorta(limite)}`, tono: "neutro" };
}

export function SeccionPrestamos() {
  const cuentas = useApp((s) => s.cuentas);
  const prestamos = useApp((s) => s.prestamos);
  const abonos = useApp((s) => s.abonosPrestamo);
  const crearPrestamo = useApp((s) => s.crearPrestamo);
  const registrarAbono = useApp((s) => s.registrarAbonoPrestamo);
  const actualizarPrestamo = useApp((s) => s.actualizarPrestamo);
  const borrarPrestamo = useApp((s) => s.borrarPrestamo);
  const borrarAbono = useApp((s) => s.borrarAbonoPrestamo);
  const { toast } = useToast();
  const esMovil = useIsMobile();

  const hoy = isoHoy();
  const elegibles = useMemo(() => cuentasElegibles(cuentas), [cuentas]);
  const personas = useMemo(() => agruparPorPersona(prestamos, abonos, hoy), [prestamos, abonos, hoy]);
  const totales = useMemo(() => totalesPrestamos(prestamos, abonos, hoy), [prestamos, abonos, hoy]);
  const nombreCuenta = (id: string) => cuentas.find((c) => c.id === id)?.nombre ?? "cuenta";

  const [abiertas, setAbiertas] = useState<Record<string, boolean>>({});
  const [confirmar, setConfirmar] = useState<string | null>(null);

  // ── Nuevo préstamo ──
  const [nuevoAbierto, setNuevoAbierto] = useState(false);
  const [nPersona, setNPersona] = useState("");
  const [nMonto, setNMonto] = useState("");
  const [nFecha, setNFecha] = useState(hoy);
  const [nCuenta, setNCuenta] = useState("");
  const [nConInteres, setNConInteres] = useState(false);
  const [nInteres, setNInteres] = useState("");
  const [nLimite, setNLimite] = useState("");
  const [nNota, setNNota] = useState("");
  const [nError, setNError] = useState("");

  function abrirNuevo(persona = "") {
    setNPersona(persona);
    setNMonto("");
    setNFecha(isoHoy());
    setNCuenta(elegibles[0]?.id ?? "");
    setNConInteres(false);
    setNInteres("");
    setNLimite("");
    setNNota("");
    setNError("");
    setNuevoAbierto(true);
  }

  function guardarNuevo() {
    if (!nPersona.trim()) return setNError("Escribe a quién le prestaste.");
    if (aNumero(nMonto) <= 0) return setNError("Escribe cuánto prestaste.");
    if (!nCuenta) return setNError("Elige de qué cuenta salió el dinero.");
    const id = crearPrestamo({
      persona: nPersona,
      capital: aNumero(nMonto),
      fecha: nFecha,
      cuentaId: nCuenta,
      interes: nConInteres ? aNumero(nInteres) : undefined,
      limite: nLimite || undefined,
      nota: nNota,
    });
    if (!id) return setNError("No pude guardar el préstamo. Revisa los datos.");
    toast({ title: "Préstamo registrado", description: `${nPersona.trim()} · ${fmtCOP(aNumero(nMonto))}` });
    setNuevoAbierto(false);
  }

  // ── Cobro ──
  const [cobroDe, setCobroDe] = useState<string | null>(null);
  const [cMonto, setCMonto] = useState("");
  const [cCapital, setCCapital] = useState("");
  const [cInteres, setCInteres] = useState("");
  const [cConInteres, setCConInteres] = useState(false);
  const [cFecha, setCFecha] = useState(hoy);
  const [cCuenta, setCCuenta] = useState("");
  const [cError, setCError] = useState("");
  const itemCobro = useMemo(() => personas.flatMap((p) => p.prestamos).find((x) => x.prestamo.id === cobroDe), [personas, cobroDe]);

  function abrirCobro(item: PrestamoConEstado) {
    const rep = sugerirReparto(item.estado, item.estado.totalPendiente);
    setCobroDe(item.prestamo.id);
    setCMonto(String(item.estado.totalPendiente));
    setCCapital(String(rep.capital));
    setCInteres(String(rep.interes));
    setCConInteres(item.estado.interesPendiente > 0);
    setCFecha(isoHoy());
    setCCuenta(elegibles.find((c) => c.id === item.prestamo.cuentaId)?.id ?? elegibles[0]?.id ?? "");
    setCError("");
  }

  /** El monto recibido se reparte solo (primero interés, luego capital); abajo se puede ajustar. */
  function cambiarMontoCobro(texto: string) {
    setCMonto(texto);
    if (!itemCobro) return;
    const rep = sugerirReparto(itemCobro.estado, aNumero(texto));
    setCCapital(String(rep.capital));
    setCInteres(String(rep.interes));
  }
  function cambiarParteCobro(parte: "capital" | "interes", texto: string) {
    const capital = parte === "capital" ? aNumero(texto) : aNumero(cCapital);
    const interes = parte === "interes" ? aNumero(texto) : aNumero(cInteres);
    if (parte === "capital") setCCapital(texto);
    else setCInteres(texto);
    setCMonto(String(capital + interes));
  }

  function guardarCobro() {
    if (!itemCobro) return;
    const res = registrarAbono(itemCobro.prestamo.id, {
      fecha: cFecha,
      capital: aNumero(cCapital),
      interes: aNumero(cInteres),
      cuentaId: cCuenta,
    });
    if (!res.ok) return setCError(res.error);
    toast({ title: "Cobro registrado", description: `${itemCobro.prestamo.persona} · ${fmtCOP(aNumero(cCapital) + aNumero(cInteres))}` });
    setCobroDe(null);
  }

  // ── Editar ──
  const [editaId, setEditaId] = useState<string | null>(null);
  const [eNombre, setENombre] = useState("");
  const [eInteres, setEInteres] = useState("");
  const [eLimite, setELimite] = useState("");
  const [eNota, setENota] = useState("");

  function abrirEdicion(item: PrestamoConEstado) {
    setEditaId(item.prestamo.id);
    setENombre(item.prestamo.persona);
    setEInteres(item.prestamo.interes ? String(item.prestamo.interes) : "");
    setELimite(item.prestamo.limite ?? "");
    setENota(item.prestamo.nota ?? "");
  }

  function guardarEdicion() {
    if (!editaId || !eNombre.trim()) return;
    actualizarPrestamo(editaId, { persona: eNombre, interes: aNumero(eInteres) || null, limite: eLimite || null, nota: eNota || null });
    toast({ title: "Préstamo actualizado" });
    setEditaId(null);
  }

  const sugerenciasPersonas = personas.map((p) => p.nombre);

  return (
    <div className="flex flex-col gap-4">
      <TituloSeccion
        derecha={
          <BotonAcento onClick={() => abrirNuevo()} disabled={elegibles.length === 0} className="px-4 py-2 text-sm">
            <Plus className="h-4 w-4" aria-hidden /> Nuevo préstamo
          </BotonAcento>
        }
      >
        Préstamos
      </TituloSeccion>

      {elegibles.length === 0 && (
        <p className="rounded-[var(--f-radio)] border border-[color:var(--f-borde)] p-3 text-sm text-[var(--f-tinta2)]">
          Para prestar necesitas una cuenta de la que salga el dinero: crea una en Ajustes → Cuentas.
        </p>
      )}

      {personas.length === 0 ? (
        <Vacio
          icono={<Handshake className="h-6 w-6" aria-hidden />}
          titulo="Aún no has prestado nada"
          texto="Cuando le prestes plata a alguien, anótalo aquí: el dinero sale de tu cuenta, no cuenta como gasto y sigue sumando en tu patrimonio."
          accion={
            elegibles.length > 0 ? (
              <BotonAcento onClick={() => abrirNuevo()} className="px-4 py-2 text-sm">
                <Plus className="h-4 w-4" aria-hidden /> Registrar el primero
              </BotonAcento>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <GlassCard>
              <p className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">Por cobrar</p>
              <p className="cifras fuente-titulo mt-1 text-xl font-bold text-[var(--f-tinta)]">{fmtCOP(totales.capitalPorCobrar + totales.interesPorCobrar)}</p>
              <p className="text-xs text-[var(--f-tinta2)]">
                {totales.personasConDeuda} {totales.personasConDeuda === 1 ? "persona" : "personas"}
              </p>
            </GlassCard>
            <GlassCard>
              <p className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">Capital</p>
              <p className="cifras fuente-titulo mt-1 text-xl font-bold text-[var(--f-tinta)]">{fmtCOP(totales.capitalPorCobrar)}</p>
              <p className="text-xs text-[var(--f-tinta2)]">ya cuenta en tu patrimonio</p>
            </GlassCard>
            <GlassCard>
              <p className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">Interés pactado</p>
              <p className="cifras fuente-titulo mt-1 text-xl font-bold text-[var(--f-tinta)]">{fmtCOP(totales.interesPorCobrar)}</p>
              <p className="text-xs text-[var(--f-tinta2)]">cuenta al cobrarlo</p>
            </GlassCard>
            <GlassCard>
              <p className="text-xs font-bold uppercase tracking-wide text-[var(--f-tinta2)]">Vencidos</p>
              <p className="cifras fuente-titulo mt-1 text-xl font-bold" style={{ color: totales.vencidos > 0 ? "var(--f-gasto)" : "var(--f-tinta)" }}>
                {totales.vencidos}
              </p>
              <p className="text-xs text-[var(--f-tinta2)]">{totales.vencidos === 1 ? "préstamo" : "préstamos"} pasados de fecha</p>
            </GlassCard>
          </div>

          <div className="flex flex-col gap-3">
            {personas.map((persona) => (
              <FichaPersona
                key={persona.clave}
                persona={persona}
                abierta={abiertas[persona.clave] ?? persona.totalPendiente > 0}
                alternar={() => setAbiertas((a) => ({ ...a, [persona.clave]: !(a[persona.clave] ?? persona.totalPendiente > 0) }))}
                hoy={hoy}
                nombreCuenta={nombreCuenta}
                confirmar={confirmar}
                setConfirmar={setConfirmar}
                onNuevo={() => abrirNuevo(persona.nombre)}
                onCobrar={abrirCobro}
                onEditar={abrirEdicion}
                onBorrarPrestamo={(id, nombre) => {
                  borrarPrestamo(id);
                  setConfirmar(null);
                  toast({ title: "Préstamo borrado", description: nombre });
                }}
                onBorrarAbono={(id) => {
                  borrarAbono(id);
                  setConfirmar(null);
                  toast({ title: "Cobro deshecho" });
                }}
              />
            ))}
          </div>
        </>
      )}

      {/* Nuevo préstamo */}
      <Sheet open={nuevoAbierto} onOpenChange={setNuevoAbierto}>
        <SheetContent side={esMovil ? "bottom" : "right"} className={CLASE_SHEET}>
          <SheetHeader className="text-left">
            <SheetTitle className="fuente-titulo text-lg font-bold text-[var(--f-tinta)]">Nuevo préstamo</SheetTitle>
            <SheetDescription className="text-xs text-[var(--f-tinta2)]">
              El dinero sale de la cuenta que elijas y queda en «Préstamos por cobrar»: no cuenta como gasto.
            </SheetDescription>
          </SheetHeader>
          <form
            className="flex flex-col gap-4 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
            onSubmit={(e) => {
              e.preventDefault();
              guardarNuevo();
            }}
          >
            <Campo etiqueta="¿A quién?">
              <input
                autoFocus
                list="personas-prestamo"
                value={nPersona}
                onChange={(e) => setNPersona(e.target.value)}
                placeholder="Tía Marta"
                aria-label="Persona a la que le prestas"
                className={CLASE_CAMPO}
              />
              <datalist id="personas-prestamo">
                {sugerenciasPersonas.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
            </Campo>
            <Campo etiqueta="¿Cuánto?">
              <CampoMonto valor={nMonto} onChange={setNMonto} etiqueta="Monto prestado" />
            </Campo>
            <div className="grid grid-cols-2 gap-3">
              <Campo etiqueta="Fecha">
                <input type="date" value={nFecha} onChange={(e) => setNFecha(e.target.value)} className={CLASE_CAMPO} />
              </Campo>
              <Campo etiqueta="Sale de">
                <select value={nCuenta} onChange={(e) => setNCuenta(e.target.value)} className={CLASE_CAMPO} aria-label="Cuenta de origen">
                  {elegibles.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </Campo>
            </div>
            <div className="flex flex-wrap gap-2">
              <Chip activo={nConInteres} onClick={() => setNConInteres((v) => !v)}>
                Con interés
              </Chip>
            </div>
            {nConInteres && (
              <Campo etiqueta="Interés total pactado">
                <CampoMonto valor={nInteres} onChange={setNInteres} etiqueta="Interés pactado" />
              </Campo>
            )}
            <Campo etiqueta="Fecha límite (opcional)">
              <input type="date" value={nLimite} onChange={(e) => setNLimite(e.target.value)} className={CLASE_CAMPO} />
            </Campo>
            <Campo etiqueta="Nota (opcional)">
              <input value={nNota} onChange={(e) => setNNota(e.target.value)} placeholder="Para el arriendo" className={CLASE_CAMPO} />
            </Campo>
            {nError && (
              <p role="alert" className="text-sm font-semibold" style={{ color: "var(--f-gasto)" }}>
                {nError}
              </p>
            )}
            <BotonAcento type="submit" className="w-full">
              <HandCoins className="h-5 w-5" aria-hidden /> Guardar préstamo
            </BotonAcento>
          </form>
        </SheetContent>
      </Sheet>

      {/* Registrar cobro */}
      <Sheet open={cobroDe != null} onOpenChange={(a) => !a && setCobroDe(null)}>
        <SheetContent side={esMovil ? "bottom" : "right"} className={CLASE_SHEET}>
          <SheetHeader className="text-left">
            <SheetTitle className="fuente-titulo text-lg font-bold text-[var(--f-tinta)]">Registrar cobro{itemCobro ? ` · ${itemCobro.prestamo.persona}` : ""}</SheetTitle>
            <SheetDescription className="text-xs text-[var(--f-tinta2)]">
              {itemCobro
                ? `Falta cobrar ${fmtCOP(itemCobro.estado.capitalPendiente)} de capital${itemCobro.estado.interesPendiente > 0 ? ` y ${fmtCOP(itemCobro.estado.interesPendiente)} de interés` : ""}.`
                : ""}
            </SheetDescription>
          </SheetHeader>
          {itemCobro && (
            <form
              className="flex flex-col gap-4 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
              onSubmit={(e) => {
                e.preventDefault();
                guardarCobro();
              }}
            >
              <Campo etiqueta="Monto recibido">
                <CampoMonto valor={cMonto} onChange={cambiarMontoCobro} etiqueta="Monto recibido" autoFocus />
              </Campo>
              <div className="flex flex-wrap gap-2">
                <Chip onClick={() => cambiarMontoCobro(String(itemCobro.estado.totalPendiente))}>Todo lo que falta</Chip>
                <Chip activo={cConInteres} onClick={() => setCConInteres((v) => !v)}>
                  Incluye interés
                </Chip>
              </div>
              <div className={cn("grid gap-3", cConInteres ? "grid-cols-2" : "grid-cols-1")}>
                <Campo etiqueta="Va al capital">
                  <input
                    inputMode="numeric"
                    value={cCapital ? fmtMiles(Number(cCapital)) : ""}
                    onChange={(e) => cambiarParteCobro("capital", soloDigitos(e.target.value))}
                    placeholder="0"
                    aria-label="Parte que va al capital"
                    className={cn(CLASE_CAMPO, "cifras")}
                  />
                </Campo>
                {cConInteres && (
                  <Campo etiqueta="Es interés">
                    <input
                      inputMode="numeric"
                      value={cInteres ? fmtMiles(Number(cInteres)) : ""}
                      onChange={(e) => cambiarParteCobro("interes", soloDigitos(e.target.value))}
                      placeholder="0"
                      aria-label="Parte que es interés"
                      className={cn(CLASE_CAMPO, "cifras")}
                    />
                  </Campo>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Campo etiqueta="Fecha">
                  <input type="date" value={cFecha} onChange={(e) => setCFecha(e.target.value)} className={CLASE_CAMPO} />
                </Campo>
                <Campo etiqueta="Entra a">
                  <select value={cCuenta} onChange={(e) => setCCuenta(e.target.value)} className={CLASE_CAMPO} aria-label="Cuenta de destino">
                    {elegibles.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre}
                      </option>
                    ))}
                  </select>
                </Campo>
              </div>
              {cError && (
                <p role="alert" className="text-sm font-semibold" style={{ color: "var(--f-gasto)" }}>
                  {cError}
                </p>
              )}
              <BotonAcento type="submit" className="w-full">
                <HandCoins className="h-5 w-5" aria-hidden /> Registrar cobro
              </BotonAcento>
            </form>
          )}
        </SheetContent>
      </Sheet>

      {/* Editar */}
      <Sheet open={editaId != null} onOpenChange={(a) => !a && setEditaId(null)}>
        <SheetContent side={esMovil ? "bottom" : "right"} className={CLASE_SHEET}>
          <SheetHeader className="text-left">
            <SheetTitle className="fuente-titulo text-lg font-bold text-[var(--f-tinta)]">Editar préstamo</SheetTitle>
            <SheetDescription className="text-xs text-[var(--f-tinta2)]">
              Para cambiar el monto o la fecha, borra el préstamo y créalo de nuevo.
            </SheetDescription>
          </SheetHeader>
          <form
            className="flex flex-col gap-4 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
            onSubmit={(e) => {
              e.preventDefault();
              guardarEdicion();
            }}
          >
            <Campo etiqueta="Persona">
              <input list="personas-prestamo" value={eNombre} onChange={(e) => setENombre(e.target.value)} className={CLASE_CAMPO} aria-label="Persona" />
            </Campo>
            <Campo etiqueta="Interés total pactado (vacío = sin interés)">
              <CampoMonto valor={eInteres} onChange={setEInteres} etiqueta="Interés pactado" />
            </Campo>
            <Campo etiqueta="Fecha límite">
              <input type="date" value={eLimite} onChange={(e) => setELimite(e.target.value)} className={CLASE_CAMPO} />
            </Campo>
            <Campo etiqueta="Nota">
              <input value={eNota} onChange={(e) => setENota(e.target.value)} className={CLASE_CAMPO} />
            </Campo>
            <BotonAcento type="submit" className="w-full">
              Guardar cambios
            </BotonAcento>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}

function FichaPersona({
  persona,
  abierta,
  alternar,
  hoy,
  nombreCuenta,
  confirmar,
  setConfirmar,
  onNuevo,
  onCobrar,
  onEditar,
  onBorrarPrestamo,
  onBorrarAbono,
}: {
  persona: ResumenPersona;
  abierta: boolean;
  alternar: () => void;
  hoy: string;
  nombreCuenta: (id: string) => string;
  confirmar: string | null;
  setConfirmar: (id: string | null) => void;
  onNuevo: () => void;
  onCobrar: (item: PrestamoConEstado) => void;
  onEditar: (item: PrestamoConEstado) => void;
  onBorrarPrestamo: (id: string, nombre: string) => void;
  onBorrarAbono: (id: string) => void;
}) {
  const saldada = persona.totalPendiente < 0.005;
  const prestadoTotal = persona.prestamos.reduce((a, p) => a + p.prestamo.capital, 0);
  const cobradoCapital = persona.prestamos.reduce((a, p) => a + p.estado.capitalPagado, 0);
  const pct = prestadoTotal > 0 ? Math.min(100, (cobradoCapital / prestadoTotal) * 100) : 0;

  return (
    <GlassCard className="flex flex-col gap-3">
      <button
        type="button"
        onClick={alternar}
        aria-expanded={abierta}
        className="flex min-h-11 w-full items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--f-acento)]"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full" style={{ background: "var(--f-fondo-embed)", color: "var(--f-acento)" }}>
          <Handshake className="h-5 w-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="fuente-titulo block truncate text-base font-bold text-[var(--f-tinta)]">{persona.nombre}</span>
          <span className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--f-tinta2)]">
            {persona.prestamos.length} {persona.prestamos.length === 1 ? "préstamo" : "préstamos"}
            {persona.vencidos > 0 && <Insignia tono="alerta">{persona.vencidos} vencido{persona.vencidos === 1 ? "" : "s"}</Insignia>}
            {saldada && <Insignia tono="ok">Saldado</Insignia>}
          </span>
        </span>
        <span className="text-right">
          <span className="cifras fuente-titulo block text-lg font-bold text-[var(--f-tinta)]">{fmtCOP(persona.totalPendiente)}</span>
          <span className="block text-[11px] text-[var(--f-tinta2)]">{saldada ? "sin deuda" : "te debe"}</span>
        </span>
        <ChevronDown className={cn("h-5 w-5 shrink-0 text-[var(--f-tinta2)] transition-transform", abierta && "rotate-180")} aria-hidden />
      </button>

      <div
        role="progressbar"
        aria-label={`Capital cobrado de ${persona.nombre}`}
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 w-full overflow-hidden rounded-full bg-[color:var(--f-fondo-embed)]"
      >
        <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${pct}%`, background: "var(--f-acento)" }} />
      </div>

      {abierta && (
        <div className="flex flex-col gap-3">
          {persona.prestamos.map((item) => {
            const { prestamo: p, estado } = item;
            const limite = p.limite && !estado.saldado ? textoLimite(p.limite, hoy) : null;
            return (
              <div key={p.id} className="flex flex-col gap-2 rounded-[calc(var(--f-radio)*0.75)] border border-[color:var(--f-borde)] p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[var(--f-tinta)]">
                      {fmtCOP(p.capital)} <span className="font-medium text-[var(--f-tinta2)]">· {fechaCorta(p.fecha)} · de {nombreCuenta(p.cuentaId)}</span>
                    </p>
                    {p.nota && <p className="truncate text-xs text-[var(--f-tinta2)]">{p.nota}</p>}
                    {p.interes ? <p className="text-xs text-[var(--f-tinta2)]">Interés pactado: {fmtCOP(p.interes)}</p> : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {limite && <Insignia tono={limite.tono}>{limite.texto}</Insignia>}
                    {estado.saldado ? <Insignia tono="ok">Saldado</Insignia> : <Insignia tono="neutro">Falta {fmtCOP(estado.totalPendiente)}</Insignia>}
                  </div>
                </div>

                {item.abonos.length > 0 && (
                  <ul className="flex flex-col gap-1 border-t border-[color:var(--f-borde)] pt-2">
                    {item.abonos.map((a) => (
                      <li key={a.id} className="flex items-center justify-between gap-2 text-xs text-[var(--f-tinta2)]">
                        <span className="min-w-0 truncate">
                          {fechaCorta(a.fecha)} · cobro de {fmtCOP(a.capital + a.interes)}
                          {a.interes > 0 ? ` (interés ${fmtCOP(a.interes)})` : ""} · a {nombreCuenta(a.cuentaId)}
                        </span>
                        {confirmar === a.id ? (
                          <span className="flex shrink-0 items-center gap-1">
                            <button type="button" onClick={() => onBorrarAbono(a.id)} className="rounded-full px-2 py-1 font-bold" style={{ color: "var(--f-gasto)" }}>
                              Sí, deshacer
                            </button>
                            <button type="button" onClick={() => setConfirmar(null)} className="rounded-full px-2 py-1 font-bold">
                              No
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmar(a.id)}
                            aria-label={`Deshacer el cobro del ${fechaCorta(a.fecha)}`}
                            className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full px-2 font-bold hover:text-[var(--f-tinta)]"
                          >
                            <Undo2 className="h-3.5 w-3.5" aria-hidden /> Deshacer
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {!estado.saldado && (
                    <BotonAcento onClick={() => onCobrar(item)} className="px-4 py-2 text-sm">
                      <HandCoins className="h-4 w-4" aria-hidden /> Registrar cobro
                    </BotonAcento>
                  )}
                  <Chip onClick={() => onEditar(item)}>
                    <Pencil className="h-3.5 w-3.5" aria-hidden /> Editar
                  </Chip>
                  {confirmar === p.id ? (
                    <span className="flex items-center gap-1 text-xs">
                      <button
                        type="button"
                        onClick={() => onBorrarPrestamo(p.id, persona.nombre)}
                        className="min-h-11 rounded-full px-3 font-bold"
                        style={{ color: "var(--f-gasto)", background: "color-mix(in srgb, var(--f-gasto) 16%, transparent)" }}
                      >
                        Sí, borrar con sus cobros
                      </button>
                      <button type="button" onClick={() => setConfirmar(null)} className="min-h-11 rounded-full px-3 font-bold text-[var(--f-tinta2)]">
                        No
                      </button>
                    </span>
                  ) : (
                    <Chip onClick={() => setConfirmar(p.id)} className="text-[color:var(--f-gasto)]">
                      <Trash2 className="h-3.5 w-3.5" aria-hidden /> Borrar
                    </Chip>
                  )}
                </div>
              </div>
            );
          })}
          <div>
            <Chip onClick={onNuevo}>
              <Plus className="h-3.5 w-3.5" aria-hidden /> Otro préstamo a {persona.nombre}
            </Chip>
          </div>
        </div>
      )}
    </GlassCard>
  );
}
