"use client";

import { useEffect, useState } from "react";

type Code = {
  _id: string;
  code: string;
  fullName: string;
  dni: string;
  active: boolean;
  lastUsedAt?: string;
};

const inputCls =
  "w-full rounded-xl border border-[#dfe2e8] bg-white px-4 py-3 text-base font-medium sm:text-sm outline-none transition focus:border-[#1b2559] focus:ring-2 focus:ring-[#1b2559]/10";

const fmtDate = (v?: string) =>
  v
    ? new Date(v).toLocaleString("es-ES", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Nunca";

export default function ContratoCodes() {
  const [codes, setCodes] = useState<Code[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [fullName, setFullName] = useState("");
  const [dni, setDni] = useState("");
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState("");

  const load = async () => {
    try {
      const res = await fetch("/api/admin/contrato-codes", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error");
      setCodes(data);
    } catch {
      setMessage("No se pudieron cargar los códigos.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, []);

  const create = async () => {
    if (!fullName.trim() || !dni.trim()) {
      setMessage("Introduce nombre completo y DNI/NIE.");
      return;
    }
    if (code && (code.length < 4 || code.length > 6)) {
      setMessage("El código debe tener entre 4 y 6 números.");
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      const res = await fetch("/api/admin/contrato-codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, dni, code }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo crear el código.");
      setFullName("");
      setDni("");
      setCode("");
      setMessage(`Código creado para ${data.fullName}: ${data.code}`);
      await load();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "No se pudo crear el código.");
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (item: Code) => {
    const res = await fetch(`/api/admin/contrato-codes/${item._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !item.active }),
    });
    if (res.ok) load();
    else setMessage("No se pudo actualizar el código.");
  };

  const remove = async (item: Code) => {
    if (!confirm(`¿Eliminar el código de ${item.fullName}? Dejará de funcionar al instante.`)) return;
    const res = await fetch(`/api/admin/contrato-codes/${item._id}`, { method: "DELETE" });
    if (res.ok) load();
    else setMessage("No se pudo eliminar el código.");
  };

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      setTimeout(() => setCopied(""), 1500);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <section className="rounded-3xl border border-[#e4e6ec] bg-white p-5 shadow-sm sm:p-7">
      <div className="border-b border-[#eef0f3] pb-5">
        <p className="text-[10px] font-extrabold uppercase tracking-[2px] text-[#8a7b4f]">
          Toma de datos
        </p>
        <h2 className="mt-1 text-2xl font-black tracking-tight">Códigos de comerciales</h2>
        <p className="mt-1 text-sm text-[#777b87]">
          Cada comercial necesita su código para abrir la página de contrato. Su nombre y
          DNI/NIE se rellenan solos en el PDF. Desactiva o elimina un código para quitarle el
          acceso al instante.
        </p>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr_1fr_auto]">
        <input
          className={inputCls}
          placeholder="Nombre completo"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
        />
        <input
          className={`${inputCls} uppercase`}
          placeholder="DNI / NIE"
          value={dni}
          onChange={(e) => setDni(e.target.value.toUpperCase())}
        />
        <input
          className={`${inputCls} font-mono`}
          inputMode="numeric"
          maxLength={6}
          placeholder="Código (auto)"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
        />
        <button
          type="button"
          onClick={create}
          disabled={saving}
          className="rounded-xl bg-[#1b2559] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#141c47] disabled:opacity-40"
        >
          {saving ? "Creando..." : "Crear código"}
        </button>
      </div>
      <p className="mt-2 text-xs text-[#9599a4]">
        Código de 4 a 6 números. Déjalo vacío para generar uno aleatorio de 6 números.
      </p>
      {message && <p className="mt-3 text-sm font-semibold text-[#555b6e]">{message}</p>}

      <div className="mt-5 divide-y divide-[#eef0f3] rounded-2xl border border-[#eef0f3]">
        {loading && <p className="p-4 text-sm text-[#9599a4]">Cargando...</p>}
        {!loading && codes.length === 0 && (
          <p className="p-4 text-sm text-[#9599a4]">Todavía no hay códigos.</p>
        )}
        {codes.map((item) => (
          <div
            key={item._id}
            className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between ${
              item.active ? "" : "opacity-55"
            }`}
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold text-[#12141c]">{item.fullName}</p>
              <p className="text-xs text-[#777b87]">
                {item.dni} · Último uso: {fmtDate(item.lastUsedAt)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => copy(item.code)}
                className="rounded-lg bg-[#eef0f8] px-3 py-2 font-mono text-sm font-bold tracking-wider text-[#1b2559]"
                title="Copiar código"
              >
                {copied === item.code ? "¡Copiado!" : item.code}
              </button>
              <button
                type="button"
                onClick={() => toggle(item)}
                className={`rounded-lg px-3 py-2 text-xs font-bold ${
                  item.active ? "bg-[#1f8a3b]/10 text-[#1f8a3b]" : "bg-[#f1f2f5] text-[#777b87]"
                }`}
              >
                {item.active ? "Activo" : "Desactivado"}
              </button>
              <button
                type="button"
                onClick={() => remove(item)}
                className="rounded-lg px-3 py-2 text-xs font-bold text-[#b3261e] hover:bg-[#b3261e]/10"
              >
                Eliminar
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
