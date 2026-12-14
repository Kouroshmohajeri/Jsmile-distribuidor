"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  DateInput,
  Field,
  Section,
  SignatureSlot,
  Toggle,
  inputCls,
  isValidDate,
  today,
} from "../contrato/ContratoForm";
import SignaturePad from "../contrato/SignaturePad";
import { parseIban } from "../contrato/contratoPdf";
import {
  MARCAS,
  canvasesToPdf,
  renderFibra,
  type FibraData,
  type LineaMovil,
  type TipoLinea,
} from "./fibraPdf";

type FormState = Omit<FibraData, "ccc" | "ibanCheck"> & { ibanInput: string };

const DRAFT_KEY = "jsmile-contrato-fibra-borrador";
const LEAVE_MSG =
  "Hay datos del contrato sin descargar. Si sales de la página se perderán. ¿Salir de todos modos?";

const emptyLine = (): LineaMovil => ({
  tarifa: "",
  tipo: "",
  numeroPortabilidad: "",
  operadorDonante: "",
  icc: "",
  numeracionSim: "",
  precio: "",
});

const lineIsEmpty = (l: LineaMovil) =>
  Object.values(l).every((v) => String(v).trim() === "");

const initialState = (): FormState => ({
  agente: "",
  nombre: "",
  nif: "",
  nacionalidad: "",
  fechaNacimiento: "",
  telefono1: "",
  telefono2: "",
  email: "",
  ibanInput: "",
  direccion: "",
  cp: "",
  poblacion: "",
  provincia: "",
  velocidadFibra: "",
  marca: "",
  marcaOtro: "",
  lineas: [emptyLine()],
  observaciones: "",
  fecha: today(),
  alta: "",
  cuotaMensual: "",
  docs: { dni: false, iban: false, factura: false, consentimiento: false },
  firmaCliente: null,
  dniCliente: "",
  firmaComercial: null,
  dniComercial: "",
});

const TIPOS: [TipoLinea, string][] = [
  ["alta", "Alta nueva"],
  ["prepago", "Prepago"],
  ["pospago", "Pospago"],
];

const money = (v: string) => v.replace(/[^\d.,]/g, "");
const digits = (v: string, max: number) => v.replace(/\D/g, "").slice(0, max);

function LineCard({
  index,
  line,
  onChange,
  onRemove,
}: {
  index: number;
  line: LineaMovil;
  onChange: (l: LineaMovil) => void;
  onRemove: () => void;
}) {
  const set = <K extends keyof LineaMovil>(k: K, v: LineaMovil[K]) => onChange({ ...line, [k]: v });
  const porta = line.tipo === "prepago" || line.tipo === "pospago";
  return (
    <div className="rounded-2xl border border-[#dfe2ec] bg-[#f8f9fc] p-3.5 sm:col-span-2 sm:p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-extrabold text-[#11183c]">Línea móvil {index + 1}</h3>
        <button
          type="button"
          onClick={onRemove}
          className="rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#b3261e] hover:bg-[#b3261e]/10"
        >
          Quitar
        </button>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Tarifa móvil">
          <input className={inputCls} value={line.tarifa} onChange={(e) => set("tarifa", e.target.value)} />
        </Field>
        <Field label="Precio (€/mes)">
          <input
            inputMode="decimal"
            placeholder="0,00"
            className={inputCls}
            value={line.precio}
            onChange={(e) => set("precio", money(e.target.value))}
          />
        </Field>
        <div className="grid grid-cols-3 gap-2 sm:col-span-2">
          {TIPOS.map(([value, label]) => (
            <Toggle
              key={value}
              label={label}
              checked={line.tipo === value}
              onChange={(v) => set("tipo", v ? value : "")}
            />
          ))}
        </div>
        {porta && (
          <>
            <Field label="Nº portabilidad">
              <input
                type="tel"
                inputMode="tel"
                className={inputCls}
                value={line.numeroPortabilidad}
                onChange={(e) => set("numeroPortabilidad", e.target.value)}
              />
            </Field>
            <Field label="Operador donante">
              <input
                className={inputCls}
                value={line.operadorDonante}
                onChange={(e) => set("operadorDonante", e.target.value)}
              />
            </Field>
          </>
        )}
        {line.tipo === "prepago" && (
          <Field
            label="ICC de la tarjeta prepago (19 dígitos)"
            full
            hint={
              <span
                className={`font-bold ${
                  line.icc.length === 0
                    ? "text-[#8a8fa3]"
                    : line.icc.length === 19
                      ? "text-[#1f8a3b]"
                      : "text-[#b3261e]"
                }`}
              >
                {line.icc.length}/19 dígitos
              </span>
            }
          >
            <input
              inputMode="numeric"
              autoComplete="off"
              className={`${inputCls} font-mono tracking-wider`}
              value={line.icc}
              onChange={(e) => set("icc", digits(e.target.value, 19))}
            />
          </Field>
        )}
        <Field label="Numeración SIM asignada" full>
          <input
            inputMode="numeric"
            autoComplete="off"
            className={`${inputCls} font-mono tracking-wider`}
            value={line.numeracionSim}
            onChange={(e) => set("numeracionSim", e.target.value.replace(/\s/g, ""))}
          />
        </Field>
      </div>
    </div>
  );
}

export default function FibraForm({
  agente,
  dniComercial,
  onLock,
}: {
  agente: string;
  dniComercial: string;
  onLock: () => void;
}) {
  const [rawForm, setForm] = useState<FormState>(initialState);
  const form = useMemo(
    () => ({ ...initialState(), ...rawForm, agente, dniComercial }),
    [rawForm, agente, dniComercial],
  );
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [restored, setRestored] = useState(false);
  const [signing, setSigning] = useState<null | "cliente" | "comercial">(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ pdf: Blob; previews: string[] } | null>(null);

  // "Fecha" is prefilled with today, so it doesn't count as data entered.
  const dirty = useMemo(
    () =>
      JSON.stringify({ ...form, fecha: "" }) !==
      JSON.stringify({ ...initialState(), agente, dniComercial, fecha: "" }),
    [form, agente, dniComercial],
  );
  const dirtyRef = useRef(dirty);
  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  // Restore a draft if the page was reloaded in this same tab.
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        const saved = sessionStorage.getItem(DRAFT_KEY);
        if (saved) {
          setForm({ ...initialState(), ...JSON.parse(saved) });
          setRestored(true);
        }
      } catch {
        /* storage unavailable */
      }
      setDraftLoaded(true);
    }, 0);
    return () => clearTimeout(t);
  }, []);

  // Keep the draft in this tab only (cleared when the tab is closed).
  useEffect(() => {
    if (!draftLoaded) return;
    try {
      if (dirty) sessionStorage.setItem(DRAFT_KEY, JSON.stringify(form));
      else sessionStorage.removeItem(DRAFT_KEY);
    } catch {
      /* storage full or unavailable */
    }
  }, [form, dirty, draftLoaded]);

  // Ask before reload / closing the tab.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!dirtyRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  // Ask before the back button / back swipe leaves the page.
  useEffect(() => {
    if (!history.state?.contratoGuard) {
      history.pushState({ ...history.state, contratoGuard: true }, "");
    }
    const onPopState = () => {
      if (dirtyRef.current && !confirm(LEAVE_MSG)) {
        history.pushState({ ...history.state, contratoGuard: true }, "");
        return;
      }
      window.removeEventListener("popstate", onPopState);
      history.back();
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Turn off pull-to-refresh on phones while on this page.
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const prev = [html.style.overscrollBehaviorY, body.style.overscrollBehaviorY];
    html.style.overscrollBehaviorY = "contain";
    body.style.overscrollBehaviorY = "contain";
    return () => {
      html.style.overscrollBehaviorY = prev[0];
      body.style.overscrollBehaviorY = prev[1];
    };
  }, []);

  // Free preview URLs when they're replaced.
  useEffect(() => {
    return () => {
      result?.previews.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [result]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setResult(null);
  };

  const setLine = (i: number, line: LineaMovil) =>
    set(
      "lineas",
      form.lineas.map((l, j) => (j === i ? line : l)),
    );

  const addLine = () => {
    set("lineas", [...form.lineas, emptyLine()]);
    setTimeout(() => {
      const cards = document.querySelectorAll("[data-linea]");
      cards[cards.length - 1]?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 50);
  };

  const removeLine = (i: number) => {
    if (!lineIsEmpty(form.lineas[i]) && !confirm(`¿Quitar la línea móvil ${i + 1}?`)) return;
    set(
      "lineas",
      form.lineas.filter((_, j) => j !== i),
    );
  };

  const iban = useMemo(() => parseIban(form.ibanInput), [form.ibanInput]);

  const fileName = useMemo(() => {
    const who = form.nombre.trim().replace(/[^\p{L}\p{N}]+/gu, "_").replace(/^_|_$/g, "");
    return `Toma_de_datos_fibra_${who || "cliente"}_${form.fecha.replace(/\//g, "-")}.pdf`;
  }, [form.nombre, form.fecha]);

  const generate = async () => {
    setError("");
    const lineas = form.lineas.filter((l) => !lineIsEmpty(l));
    const missing: string[] = [];
    if (!form.nombre.trim()) missing.push("nombre completo");
    if (!form.nif.trim()) missing.push("NIF/NIE");
    if (!form.marca) missing.push("marca contratada");
    if (form.marca === "OTRO" && !form.marcaOtro.trim()) missing.push("nombre de la otra marca");
    if (!form.velocidadFibra.trim() && lineas.length === 0) missing.push("fibra o al menos una línea móvil");
    lineas.forEach((l, i) => {
      if (l.tipo === "prepago" && l.icc && l.icc.length !== 19)
        missing.push(`ICC de 19 dígitos en la línea ${i + 1}`);
    });
    if (form.fechaNacimiento && !isValidDate(form.fechaNacimiento))
      missing.push("fecha de nacimiento correcta (dd/mm/aaaa)");
    if (!isValidDate(form.fecha)) missing.push("fecha correcta (dd/mm/aaaa)");
    if (missing.length) {
      setError(`Falta: ${missing.join(", ")}.`);
      return;
    }
    // The client's signature is optional: warn, but let the comercial continue.
    if (
      !form.firmaCliente &&
      !confirm("Falta la firma del cliente. ¿Generar el PDF sin firma?")
    ) {
      setError("Falta la firma del cliente. Puedes firmar en «Firmas» o generar el PDF sin ella.");
      return;
    }

    setBusy(true);
    try {
      const data: FibraData = {
        ...form,
        lineas: lineas.map((l) => ({
          ...l,
          // Only keep what applies to the chosen type.
          numeroPortabilidad: l.tipo === "alta" ? "" : l.numeroPortabilidad,
          operadorDonante: l.tipo === "alta" ? "" : l.operadorDonante,
          icc: l.tipo === "prepago" ? l.icc : "",
        })),
        ccc: iban.ccc,
        ibanCheck: iban.check,
      };
      const canvases = await renderFibra(data);
      const pdf = await canvasesToPdf(canvases);
      const previews = await Promise.all(
        canvases.map(
          (c) =>
            new Promise<string>((res, rej) =>
              c.toBlob((b) => (b ? res(URL.createObjectURL(b)) : rej(new Error("preview"))), "image/jpeg", 0.8),
            ),
        ),
      );
      setResult({ pdf, previews });
      setTimeout(
        () => document.getElementById("contrato-resultado")?.scrollIntoView({ behavior: "smooth" }),
        50,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo generar el PDF.");
    } finally {
      setBusy(false);
    }
  };

  const download = () => {
    if (!result) return;
    const url = URL.createObjectURL(result.pdf);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const file = result ? new File([result.pdf], fileName, { type: "application/pdf" }) : null;
  const canShare =
    typeof navigator !== "undefined" &&
    !!file &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] });

  const share = async () => {
    if (!file) return;
    try {
      await navigator.share({ files: [file], title: fileName });
    } catch {
      /* user closed the share sheet */
    }
  };

  const clearDraft = () => {
    try {
      sessionStorage.removeItem(DRAFT_KEY);
    } catch {
      /* ignore */
    }
  };

  const switchAgent = () => {
    if (
      !confirm(
        dirty
          ? `${LEAVE_MSG}\n\nSe cerrará la sesión de ${agente}.`
          : `¿Cerrar la sesión de ${agente} en este dispositivo?`,
      )
    )
      return;
    dirtyRef.current = false;
    clearDraft();
    onLock();
    fetch("/api/contrato/acceso", { method: "DELETE" }).catch(() => {});
  };

  const reset = () => {
    if (!confirm("¿Borrar todos los datos y empezar un contrato nuevo?")) return;
    setForm(initialState());
    setRestored(false);
    clearDraft();
    setResult(null);
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <main className="min-h-screen bg-[#f5f6f9] pb-16 text-[#12141c]">
      <header className="bg-[#11183c] text-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[2.5px] text-[#aeb5d0]">jsmile.es</p>
            <h1 className="text-xl font-extrabold">Toma de datos</h1>
            <p className="text-xs text-[#aeb5d0]">Fibra y móvil</p>
          </div>
          <Link
            href="/dashboard"
            onClick={(e) => {
              if (dirty && !confirm(LEAVE_MSG)) e.preventDefault();
            }}
            className="rounded-xl bg-white/10 px-3.5 py-2 text-sm font-bold"
          >
            Volver
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-3xl space-y-4 px-3 pt-4 sm:px-4">
        {restored && (
          <p className="rounded-xl bg-[#1f8a3b]/10 px-4 py-3 text-sm font-bold text-[#1f8a3b]">
            Se han recuperado los datos que había antes de recargar la página.
          </p>
        )}

        <section className="rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(17,24,60,0.06)] sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="block text-xs font-bold text-[#5b6073]">Agente comercial</span>
              <p className="truncate text-base font-extrabold text-[#11183c]">{agente}</p>
              <p className="text-xs text-[#8a8fa3]">DNI/NIE {dniComercial}</p>
            </div>
            <button
              type="button"
              onClick={switchAgent}
              className="shrink-0 rounded-xl border border-[#dfe2ec] px-3 py-2 text-xs font-bold text-[#11183c]"
            >
              Cambiar comercial
            </button>
          </div>
        </section>

        <Section n={1} title="Datos del cliente">
          <Field label="Nombre completo" full>
            <input className={inputCls} autoComplete="off" value={form.nombre} onChange={(e) => set("nombre", e.target.value)} />
          </Field>
          <Field label="NIF / NIE">
            <input
              className={`${inputCls} uppercase`}
              autoCapitalize="characters"
              autoComplete="off"
              value={form.nif}
              onChange={(e) => set("nif", e.target.value.toUpperCase())}
            />
          </Field>
          <Field label="Nacionalidad">
            <input className={inputCls} value={form.nacionalidad} onChange={(e) => set("nacionalidad", e.target.value)} />
          </Field>
          <Field label="Fecha de nacimiento">
            <DateInput value={form.fechaNacimiento} onChange={(v) => set("fechaNacimiento", v)} />
          </Field>
          <Field label="Teléfono principal">
            <input type="tel" inputMode="tel" className={inputCls} value={form.telefono1} onChange={(e) => set("telefono1", e.target.value)} />
          </Field>
          <Field label="Teléfono secundario">
            <input type="tel" inputMode="tel" className={inputCls} value={form.telefono2} onChange={(e) => set("telefono2", e.target.value)} />
          </Field>
          <Field label="Correo electrónico">
            <input type="email" inputMode="email" autoCapitalize="none" className={inputCls} value={form.email} onChange={(e) => set("email", e.target.value)} />
          </Field>
          <Field
            label="IBAN"
            full
            hint={
              form.ibanInput.trim() === "" ? (
                <span className="text-[#8a8fa3]">Escribe el IBAN completo: ES + 22 dígitos.</span>
              ) : iban.valid ? (
                <span className="font-bold text-[#1f8a3b]">✓ IBAN válido · {iban.iban.replace(/(.{4})/g, "$1 ").trim()}</span>
              ) : (
                <span className="font-bold text-[#b3261e]">Revisa el IBAN: no es válido o está incompleto.</span>
              )
            }
          >
            <input
              className={`${inputCls} font-mono uppercase tracking-wider`}
              autoCapitalize="characters"
              autoComplete="off"
              placeholder="ES00 0000 0000 0000 0000 0000"
              value={form.ibanInput}
              onChange={(e) => set("ibanInput", e.target.value.toUpperCase())}
            />
          </Field>
        </Section>

        <Section n={2} title="Dirección completa">
          <Field label="Dirección completa" full>
            <input className={inputCls} value={form.direccion} onChange={(e) => set("direccion", e.target.value)} />
          </Field>
          <Field label="Código postal">
            <input inputMode="numeric" maxLength={5} className={inputCls} value={form.cp} onChange={(e) => set("cp", digits(e.target.value, 5))} />
          </Field>
          <Field label="Población">
            <input className={inputCls} value={form.poblacion} onChange={(e) => set("poblacion", e.target.value)} />
          </Field>
          <Field label="Provincia">
            <input className={inputCls} value={form.provincia} onChange={(e) => set("provincia", e.target.value)} />
          </Field>
        </Section>

        <Section n={3} title="Servicios contratados">
          <div className="sm:col-span-2">
            <span className="mb-1.5 block text-xs font-bold text-[#5b6073]">Marca contratada</span>
            <div className="flex flex-wrap gap-2">
              {MARCAS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => set("marca", form.marca === m ? "" : m)}
                  className={`rounded-xl border px-3.5 py-2.5 text-sm font-extrabold transition ${
                    form.marca === m
                      ? "border-[#11183c] bg-[#11183c] text-white"
                      : "border-[#dfe2ec] bg-white text-[#5b6073]"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
          {form.marca === "OTRO" && (
            <Field label="¿Qué marca?" full>
              <input className={inputCls} value={form.marcaOtro} onChange={(e) => set("marcaOtro", e.target.value)} />
            </Field>
          )}
          <Field label="Convergente · Velocidad fibra" full>
            <input
              className={inputCls}
              placeholder="Ej. 1 Gb"
              value={form.velocidadFibra}
              onChange={(e) => set("velocidadFibra", e.target.value)}
            />
          </Field>

          {form.lineas.map((line, i) => (
            <div key={i} data-linea className="sm:col-span-2">
              <LineCard index={i} line={line} onChange={(l) => setLine(i, l)} onRemove={() => removeLine(i)} />
            </div>
          ))}

          <button
            type="button"
            onClick={addLine}
            className="flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#c3c8d6] py-3.5 text-sm font-extrabold text-[#11183c] sm:col-span-2"
          >
            <span className="text-lg leading-none">+</span> Añadir línea móvil
          </button>

          <Field label="Alta (€)">
            <input inputMode="decimal" placeholder="0,00" className={inputCls} value={form.alta} onChange={(e) => set("alta", money(e.target.value))} />
          </Field>
          <Field label="Cuota mensual total, IVA incluido (€)">
            <input
              inputMode="decimal"
              placeholder="0,00"
              className={inputCls}
              value={form.cuotaMensual}
              onChange={(e) => set("cuotaMensual", money(e.target.value))}
            />
          </Field>
        </Section>

        <Section n={4} title="Documentación recibida">
          <Toggle label="DNI / NIE" checked={form.docs.dni} onChange={(v) => set("docs", { ...form.docs, dni: v })} />
          <Toggle label="IBAN" checked={form.docs.iban} onChange={(v) => set("docs", { ...form.docs, iban: v })} />
          <Toggle label="Factura" checked={form.docs.factura} onChange={(v) => set("docs", { ...form.docs, factura: v })} />
          <Toggle
            label="Consentimiento"
            checked={form.docs.consentimiento}
            onChange={(v) => set("docs", { ...form.docs, consentimiento: v })}
          />
          <Field label="Observaciones" full>
            <textarea rows={3} className={`${inputCls} resize-none`} value={form.observaciones} onChange={(e) => set("observaciones", e.target.value)} />
          </Field>
          <Field label="Fecha">
            <DateInput value={form.fecha} onChange={(v) => set("fecha", v)} />
          </Field>
        </Section>

        <Section n={5} title="Firmas">
          <div className="space-y-3">
            <SignatureSlot
              label="Firma cliente"
              value={form.firmaCliente}
              onOpen={() => setSigning("cliente")}
              onClear={() => set("firmaCliente", null)}
            />
            <Field label="DNI cliente">
              <input
                className={`${inputCls} uppercase`}
                autoCapitalize="characters"
                value={form.dniCliente}
                onChange={(e) => set("dniCliente", e.target.value.toUpperCase())}
              />
            </Field>
            {!form.dniCliente && form.nif && (
              <button type="button" onClick={() => set("dniCliente", form.nif)} className="text-xs font-bold text-[#11183c] underline">
                Usar el NIF/NIE del cliente
              </button>
            )}
          </div>
          <div className="space-y-3">
            <SignatureSlot
              label="Firma comercial"
              value={form.firmaComercial}
              onOpen={() => setSigning("comercial")}
              onClear={() => set("firmaComercial", null)}
            />
            <Field label="DNI comercial">
              <input className={`${inputCls} bg-[#f5f6f9] font-bold uppercase`} value={form.dniComercial} readOnly />
            </Field>
          </div>
        </Section>

        {error && <p className="rounded-xl bg-[#b3261e]/10 px-4 py-3 text-sm font-bold text-[#b3261e]">{error}</p>}

        <button
          type="button"
          onClick={generate}
          disabled={busy}
          className="w-full rounded-2xl bg-[#11183c] py-4 text-base font-extrabold text-white shadow-lg disabled:opacity-60"
        >
          {busy ? "Generando PDF..." : "Generar contrato en PDF"}
        </button>

        {result && (
          <section id="contrato-resultado" className="space-y-3 rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(17,24,60,0.06)] sm:p-6">
            <h2 className="text-base font-extrabold text-[#11183c]">
              Contrato listo{result.previews.length > 1 ? ` · ${result.previews.length} páginas` : ""}
            </h2>
            {result.previews.map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={src} src={src} alt={`Página ${i + 1} del contrato`} className="w-full rounded-xl border border-[#dfe2ec]" />
            ))}
            <div className="flex flex-col gap-2 sm:flex-row">
              <button type="button" onClick={download} className="flex-1 rounded-xl bg-[#1f8a3b] py-3.5 text-sm font-extrabold text-white">
                Descargar PDF
              </button>
              {canShare && (
                <button type="button" onClick={share} className="flex-1 rounded-xl bg-[#11183c] py-3.5 text-sm font-extrabold text-white">
                  Compartir (WhatsApp, email...)
                </button>
              )}
            </div>
            <button type="button" onClick={reset} className="w-full py-2 text-xs font-bold text-[#5b6073] underline">
              Nuevo contrato
            </button>
          </section>
        )}
      </div>

      {signing && (
        <SignaturePad
          title={signing === "cliente" ? "Firma del cliente" : "Firma del comercial"}
          onCancel={() => setSigning(null)}
          onSave={(png) => {
            set(signing === "cliente" ? "firmaCliente" : "firmaComercial", png);
            setSigning(null);
          }}
        />
      )}
    </main>
  );
}
