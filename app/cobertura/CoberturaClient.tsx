"use client";

import Link from "next/link";
import { useState } from "react";

import { inputCls } from "../contrato/ContratoForm";

type Item = { address: string; gescal: string };

export default function CoberturaClient({
  agente,
  onLock,
}: {
  agente: string;
  onLock: () => void;
}) {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [items, setItems] = useState<Item[] | null>(null);
  const [selected, setSelected] = useState<Item | null>(null);
  const [copied, setCopied] = useState(false);

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    if (q.trim().length < 4) {
      setError("Escribe la calle, el número y el municipio.");
      return;
    }
    setBusy(true);
    setError("");
    setSelected(null);
    try {
      const res = await fetch(`/api/cobertura/direccion?q=${encodeURIComponent(q.trim())}`, {
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        onLock();
        return;
      }
      if (!res.ok) throw new Error(data.error || "No se pudo buscar la dirección.");
      setItems(data.items ?? []);
    } catch (err) {
      setItems(null);
      setError(err instanceof Error ? err.message : "No se pudo buscar la dirección.");
    } finally {
      setBusy(false);
    }
  };

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  };

  const lock = () => {
    if (!confirm(`¿Cerrar la sesión de ${agente} en este dispositivo?`)) return;
    onLock();
    fetch("/api/contrato/acceso", { method: "DELETE" }).catch(() => {});
  };

  return (
    <main className="min-h-screen bg-[#f5f6f9] pb-16 text-[#12141c]">
      <header className="bg-[#11183c] text-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[2.5px] text-[#aeb5d0]">jsmile.es</p>
            <h1 className="text-xl font-extrabold">Cobertura</h1>
            <p className="text-xs text-[#aeb5d0]">Consulta por dirección · Likes Telecom</p>
          </div>
          <Link href="/dashboard" className="rounded-xl bg-white/10 px-3.5 py-2 text-sm font-bold">
            Volver
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-3xl space-y-4 px-3 pt-4 sm:px-4">
        <form
          onSubmit={search}
          className="space-y-3 rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(17,24,60,0.06)] sm:p-6"
        >
          <label className="block">
            <span className="mb-1.5 block text-xs font-bold text-[#5b6073]">Dirección del cliente</span>
            <input
              className={inputCls}
              autoComplete="off"
              enterKeyHint="search"
              placeholder="Calle Mayor 12, Madrid"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <span className="mt-1 block text-xs text-[#8a8fa3]">
              Calle, número y municipio. Ejemplo: Avenida de Europa 26, Pozuelo
            </span>
          </label>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-[#11183c] py-3.5 text-sm font-extrabold text-white disabled:opacity-60"
          >
            {busy ? "Buscando..." : "Buscar dirección"}
          </button>
          {error && <p className="text-sm font-bold text-[#b3261e]">{error}</p>}
        </form>

        {items && !selected && (
          <section className="rounded-2xl bg-white p-2 shadow-[0_1px_3px_rgba(17,24,60,0.06)]">
            {items.length === 0 ? (
              <p className="p-4 text-sm text-[#5b6073]">
                No aparece ninguna dirección. Revisa el número y el municipio, o prueba sin abreviaturas
                (&quot;Calle&quot; en vez de &quot;C/&quot;).
              </p>
            ) : (
              <>
                <p className="px-3 pb-1 pt-3 text-xs font-bold text-[#5b6073]">
                  {items.length === 1 ? "1 dirección encontrada" : `${items.length} direcciones encontradas`} ·
                  elige la del cliente
                </p>
                <ul className="divide-y divide-[#eef0f3]">
                  {items.map((item) => (
                    <li key={item.gescal + item.address}>
                      <button
                        type="button"
                        onClick={() => setSelected(item)}
                        className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-3.5 text-left hover:bg-[#f5f6f9]"
                      >
                        <span className="text-sm font-bold text-[#11183c]">{item.address}</span>
                        <span className="text-lg text-[#9aa0b8]">›</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        )}

        {selected && (
          <section className="space-y-4 rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(17,24,60,0.06)] sm:p-6">
            <div>
              <p className="text-xs font-bold text-[#5b6073]">Dirección</p>
              <p className="text-base font-extrabold text-[#11183c]">{selected.address}</p>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl bg-[#f5f6f9] px-4 py-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#5b6073]">Código GESCAL</p>
                <p className="truncate font-mono text-base font-bold tracking-wider text-[#11183c]">
                  {selected.gescal}
                </p>
              </div>
              <button
                type="button"
                onClick={() => copy(selected.gescal)}
                className="shrink-0 rounded-lg bg-[#11183c] px-3 py-2 text-xs font-bold text-white"
              >
                {copied ? "¡Copiado!" : "Copiar"}
              </button>
            </div>
            <p className="rounded-xl bg-[#fff6e0] px-4 py-3 text-sm text-[#6b5313]">
              La dirección existe en el catálogo de Likes Telecom. Para confirmar si llega la fibra y a
              qué velocidad, consulta el GESCAL en el portal de Likes.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <a
                href="https://wd.likestelecom.com"
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 rounded-xl bg-[#1f8a3b] py-3.5 text-center text-sm font-extrabold text-white"
              >
                Abrir portal de Likes
              </a>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="flex-1 rounded-xl border border-[#dfe2ec] py-3.5 text-sm font-extrabold text-[#11183c]"
              >
                Elegir otra dirección
              </button>
            </div>
          </section>
        )}

        <div className="flex items-center justify-between px-1 text-xs text-[#8a8fa3]">
          <span>Comercial: {agente}</span>
          <button type="button" onClick={lock} className="font-bold text-[#11183c] underline">
            Cambiar comercial
          </button>
        </div>
      </div>
    </main>
  );
}
