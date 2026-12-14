"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import SignaturePad from "./SignaturePad";
import {
  canvasToPdf,
  parseIban,
  renderContrato,
  type ContratoData,
  type Servicio,
} from "./contratoPdf";

export const today = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
};

/** Mask any typing into dd/mm/yyyy. */
export const maskDate = (raw: string) => {
  const d = raw.replace(/\D/g, "").slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
};

export const isValidDate = (v: string) => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v);
  if (!m) return false;
  const [day, month, year] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(year, month - 1, day);
  return dt.getFullYear() === year && dt.getMonth() === month - 1 && dt.getDate() === day;
};

type FormState = Omit<ContratoData, "ccc" | "ibanCheck" | "docs"> & {
  ibanInput: string;
  docs: Omit<ContratoData["docs"], "firma">;
};

const DRAFT_KEY = "jsmile-contrato-borrador";
const LEAVE_MSG =
  "Hay datos del contrato sin descargar. Si sales de la página se perderán. ¿Salir de todos modos?";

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
  servicio: "",
  packHogar: false,
  packGas: false,
  companiaActual: "",
  nombrePack: "",
  tarjeta1: "",
  tarjeta2: "",
  docs: { dni: false, factura: false, iban: false, consentimiento: false },
  observaciones: "",
  fecha: today(),
  firmaCliente: null,
  dniCliente: "",
  firmaComercial: null,
  dniComercial: "",
});

export const inputCls =
  "w-full rounded-xl border border-[#dfe2ec] bg-white px-3.5 py-3 text-base text-[#12141c] outline-none transition placeholder:text-[#b3b8c7] focus:border-[#11183c] focus:ring-2 focus:ring-[#11183c]/10";

export function Section({
  n,
  title,
  children,
}: {
  n: number;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(17,24,60,0.06)] sm:p-6">
      <h2 className="mb-4 flex items-center gap-2.5 text-base font-extrabold text-[#11183c]">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#11183c] text-xs text-white">
          {n}
        </span>
        {title}
      </h2>
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">{children}</div>
    </section>
  );
}

export function Field({
  label,
  full,
  hint,
  children,
}: {
  label: string;
  full?: boolean;
  hint?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <label className={`block ${full ? "sm:col-span-2" : ""}`}>
      <span className="mb-1.5 block text-xs font-bold text-[#5b6073]">
        {label}
      </span>
      {children}
      {hint && <span className="mt-1 block text-xs">{hint}</span>}
    </label>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange?: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onChange?.(!checked)}
      className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-sm font-bold transition ${
        checked
          ? "border-[#1f8a3b] bg-[#1f8a3b]/8 text-[#11183c]"
          : "border-[#dfe2ec] bg-white text-[#5b6073]"
      } ${disabled ? "opacity-80" : ""}`}
    >
      <span
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 ${
          checked ? "border-[#1f8a3b] bg-[#1f8a3b] text-white" : "border-[#c3c8d6]"
        }`}
      >
        {checked && (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5">
            <path d="m5 12 5 5L20 7" />
          </svg>
        )}
      </span>
      {label}
    </button>
  );
}

export function DateInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const v = value ?? "";
  const invalid = v.length === 10 && !isValidDate(v);
  return (
    <>
      <input
        inputMode="numeric"
        placeholder="dd/mm/aaaa"
        maxLength={10}
        className={`${inputCls} ${invalid ? "border-[#b3261e]" : ""}`}
        value={v}
        onChange={(e) => onChange(maskDate(e.target.value))}
      />
      {invalid && (
        <span className="mt-1 block text-xs font-bold text-[#b3261e]">Fecha no válida</span>
      )}
    </>
  );
}

function GiftCardInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const v = value ?? "";
  const n = v.length;
  return (
    <>
      <input
        inputMode="numeric"
        autoComplete="off"
        placeholder="20 dígitos"
        maxLength={20}
        className={`${inputCls} font-mono tracking-wider`}
        value={v}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 20))}
      />
      <span
        className={`mt-1 block text-xs font-bold ${
          n === 0 ? "text-[#8a8fa3]" : n === 20 ? "text-[#1f8a3b]" : "text-[#b3261e]"
        }`}
      >
        {n}/20 dígitos
      </span>
    </>
  );
}

export function SignatureSlot({
  label,
  value,
  onOpen,
  onClear,
}: {
  label: string;
  value: string | null;
  onOpen: () => void;
  onClear: () => void;
}) {
  return (
    <div className="sm:col-span-1">
      <span className="mb-1.5 block text-xs font-bold text-[#5b6073]">{label}</span>
      <button
        type="button"
        onClick={onOpen}
        className={`flex h-28 w-full items-center justify-center rounded-xl border-2 border-dashed transition ${
          value ? "border-[#1f8a3b] bg-white" : "border-[#c3c8d6] bg-[#f8f9fc]"
        }`}
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt={label} className="max-h-24 max-w-[90%] object-contain" />
        ) : (
          <span className="flex items-center gap-2 text-sm font-bold text-[#11183c]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
            </svg>
            Tocar para firmar
          </span>
        )}
      </button>
      {value && (
        <div className="mt-1.5 flex gap-3 text-xs font-bold">
          <button type="button" onClick={onOpen} className="text-[#11183c] underline">
            Repetir firma
          </button>
          <button type="button" onClick={onClear} className="text-[#b3261e] underline">
            Quitar
          </button>
        </div>
      )}
    </div>
  );
}

export default function ContratoForm({
  agente,
  dniComercial,
  onLock,
}: {
  agente: string;
  dniComercial: string;
  onLock: () => void;
}) {
  const [rawForm, setForm] = useState<FormState>(initialState);
  // Fill any field missing from an older saved draft / Fast Refresh state.
  // The comercial's name and DNI always come from their access code.
  const form = useMemo(
    () => ({ ...initialState(), ...rawForm, agente, dniComercial }),
    [rawForm, agente, dniComercial],
  );
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [restored, setRestored] = useState(false);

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
  const [signing, setSigning] = useState<null | "cliente" | "comercial">(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ pdf: Blob; preview: string } | null>(null);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setResult(null);
  };

  const iban = useMemo(() => parseIban(form.ibanInput), [form.ibanInput]);

  // Free the preview URL when it's replaced.
  useEffect(() => {
    return () => {
      if (result) URL.revokeObjectURL(result.preview);
    };
  }, [result]);

  const fileName = useMemo(() => {
    const who = form.nombre.trim().replace(/[^\p{L}\p{N}]+/gu, "_").replace(/^_|_$/g, "");
    return `Toma_de_datos_${who || "cliente"}_${form.fecha.replace(/\//g, "-")}.pdf`;
  }, [form.nombre, form.fecha]);

  const generate = async () => {
    setError("");
    const missing: string[] = [];
    if (!form.agente.trim()) missing.push("agente comercial");
    if (!form.nombre.trim()) missing.push("nombre completo");
    if (!form.nif.trim()) missing.push("NIF/NIE");
    if (!form.servicio && !form.packHogar && !form.packGas) missing.push("servicio a contratar");
    if (form.fechaNacimiento && !isValidDate(form.fechaNacimiento))
      missing.push("fecha de nacimiento correcta (dd/mm/aaaa)");
    if (!isValidDate(form.fecha)) missing.push("fecha correcta (dd/mm/aaaa)");
    if (form.tarjeta1 && form.tarjeta1.length !== 20) missing.push("tarjeta regalo 1 con 20 dígitos");
    if (form.tarjeta2 && form.tarjeta2.length !== 20) missing.push("tarjeta regalo 2 con 20 dígitos");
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
      const data: ContratoData = {
        ...form,
        ccc: iban.ccc,
        ibanCheck: iban.check,
        docs: { ...form.docs, firma: Boolean(form.firmaCliente) },
      };
      const canvas = await renderContrato(data);
      const pdf = await canvasToPdf(canvas);
      const previewBlob = await new Promise<Blob>((res, rej) =>
        canvas.toBlob((b) => (b ? res(b) : rej(new Error("preview"))), "image/jpeg", 0.85),
      );
      setResult({ pdf, preview: URL.createObjectURL(previewBlob) });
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

  const switchAgent = async () => {
    if (
      !confirm(
        dirty
          ? `${LEAVE_MSG}\n\nSe cerrará la sesión de ${agente}.`
          : `¿Cerrar la sesión de ${agente} en este dispositivo?`,
      )
    )
      return;
    dirtyRef.current = false;
    try {
      sessionStorage.removeItem(DRAFT_KEY);
    } catch {
      /* ignore */
    }
    onLock();
    fetch("/api/contrato/acceso", { method: "DELETE" }).catch(() => {});
  };

  const reset = () => {
    if (!confirm("¿Borrar todos los datos y empezar un contrato nuevo?")) return;
    setForm(initialState());
    setRestored(false);
    try {
      sessionStorage.removeItem(DRAFT_KEY);
    } catch {
      /* ignore */
    }
    setResult(null);
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <main className="min-h-screen bg-[#f5f6f9] pb-16 text-[#12141c]">
      <header className="bg-[#11183c] text-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[2.5px] text-[#aeb5d0]">
              jsmile.es
            </p>
            <h1 className="text-xl font-extrabold">Toma de datos</h1>
            <p className="text-xs text-[#aeb5d0]">Para la contratación de servicios</p>
          </div>
          <Link
            href="/comparativa"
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
              inputMode="text"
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
            <input inputMode="numeric" maxLength={5} className={inputCls} value={form.cp} onChange={(e) => set("cp", e.target.value.replace(/\D/g, ""))} />
          </Field>
          <Field label="Población">
            <input className={inputCls} value={form.poblacion} onChange={(e) => set("poblacion", e.target.value)} />
          </Field>
          <Field label="Provincia">
            <input className={inputCls} value={form.provincia} onChange={(e) => set("provincia", e.target.value)} />
          </Field>
        </Section>

        <Section n={3} title="Servicio a contratar">
          <div className="grid grid-cols-3 gap-2 sm:col-span-2">
            {(
              [
                ["luz", "A. Luz"],
                ["gas", "B. Gas"],
                ["luzGas", "C. Luz y Gas"],
              ] as [Servicio, string][]
            ).map(([value, label]) => (
              <Toggle
                key={value}
                label={label}
                checked={form.servicio === value}
                onChange={(v) => set("servicio", v ? value : "")}
              />
            ))}
          </div>
          <Toggle label="Pack Mantenimiento Hogar" checked={form.packHogar} onChange={(v) => set("packHogar", v)} />
          <Toggle label="Pack Mantenimiento gas" checked={form.packGas} onChange={(v) => set("packGas", v)} />
          <Field label="Compañía actual">
            <input className={inputCls} value={form.companiaActual} onChange={(e) => set("companiaActual", e.target.value)} />
          </Field>
          <Field label="Compañía contratada">
            <input className={`${inputCls} bg-[#f5f6f9] font-bold`} value="Iberdrola" readOnly />
          </Field>
          <Field label="Nombre del pack" full>
            <input className={inputCls} value={form.nombrePack} onChange={(e) => set("nombrePack", e.target.value)} />
          </Field>
          <Field label="Tarjeta regalo 1">
            <GiftCardInput value={form.tarjeta1} onChange={(v) => set("tarjeta1", v)} />
          </Field>
          <Field label="Tarjeta regalo 2">
            <GiftCardInput value={form.tarjeta2} onChange={(v) => set("tarjeta2", v)} />
          </Field>
        </Section>

        <Section n={4} title="Documentación recibida">
          <Toggle label="DNI / NIE" checked={form.docs.dni} onChange={(v) => set("docs", { ...form.docs, dni: v })} />
          <Toggle label="Factura" checked={form.docs.factura} onChange={(v) => set("docs", { ...form.docs, factura: v })} />
          <Toggle label="IBAN" checked={form.docs.iban} onChange={(v) => set("docs", { ...form.docs, iban: v })} />
          <Toggle
            label="Consentimiento"
            checked={form.docs.consentimiento}
            onChange={(v) => set("docs", { ...form.docs, consentimiento: v })}
          />
          <Toggle label="Firma cliente (automático al firmar)" checked={Boolean(form.firmaCliente)} disabled />
          <Field label="Observaciones" full>
            <textarea
              rows={4}
              className={`${inputCls} resize-none`}
              value={form.observaciones}
              onChange={(e) => set("observaciones", e.target.value)}
            />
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
                placeholder={form.nif || ""}
                value={form.dniCliente}
                onChange={(e) => set("dniCliente", e.target.value.toUpperCase())}
              />
            </Field>
            {!form.dniCliente && form.nif && (
              <button
                type="button"
                onClick={() => set("dniCliente", form.nif)}
                className="text-xs font-bold text-[#11183c] underline"
              >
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
              <input
                className={`${inputCls} bg-[#f5f6f9] font-bold uppercase`}
                value={form.dniComercial}
                readOnly
              />
            </Field>
          </div>
        </Section>

        {error && (
          <p className="rounded-xl bg-[#b3261e]/10 px-4 py-3 text-sm font-bold text-[#b3261e]">{error}</p>
        )}

        <button
          type="button"
          onClick={generate}
          disabled={busy}
          className="w-full rounded-2xl bg-[#11183c] py-4 text-base font-extrabold text-white shadow-lg disabled:opacity-60"
        >
          {busy ? "Generando PDF..." : "Generar contrato en PDF"}
        </button>

        {result && (
          <section
            id="contrato-resultado"
            className="space-y-3 rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(17,24,60,0.06)] sm:p-6"
          >
            <h2 className="text-base font-extrabold text-[#11183c]">Contrato listo</h2>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={result.preview}
              alt="Vista previa del contrato"
              className="w-full rounded-xl border border-[#dfe2ec]"
            />
            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={download}
                className="flex-1 rounded-xl bg-[#1f8a3b] py-3.5 text-sm font-extrabold text-white"
              >
                Descargar PDF
              </button>
              {canShare && (
                <button
                  type="button"
                  onClick={share}
                  className="flex-1 rounded-xl bg-[#11183c] py-3.5 text-sm font-extrabold text-white"
                >
                  Compartir (WhatsApp, email...)
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={reset}
              className="w-full py-2 text-xs font-bold text-[#5b6073] underline"
            >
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
