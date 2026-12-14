"use client";

import Link from "next/link";
import { useState } from "react";

export default function CodeGate({
  onUnlock,
  subtitle = "Para la contratación de servicios",
  backHref = "/comparativa",
  backLabel = "Volver a la comparativa",
}: {
  onUnlock: (agent: { fullName: string; dni: string }) => void;
  subtitle?: string;
  backHref?: string;
  backLabel?: string;
}) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/contrato/acceso", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Código no válido.");
      onUnlock({ fullName: data.fullName, dni: data.dni });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Código no válido.");
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen flex-col bg-[#11183c] px-5 text-white">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
        <p className="text-[10px] font-bold uppercase tracking-[2.5px] text-[#aeb5d0]">jsmile.es</p>
        <h1 className="mt-1 text-2xl font-extrabold">Toma de datos</h1>
        <p className="text-xs font-bold text-[#aeb5d0]">{subtitle}</p>
        <p className="mt-2 text-sm text-[#aeb5d0]">
          Introduce tu código de comercial para rellenar el contrato.
        </p>

        <form onSubmit={submit} className="mt-6 space-y-3">
          <input
            autoFocus
            autoComplete="off"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={6}
            spellCheck={false}
            placeholder="••••"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className="w-full rounded-2xl border-2 border-white/15 bg-white/5 px-4 py-4 text-center font-mono text-2xl font-bold tracking-[0.3em] text-white outline-none placeholder:text-white/30 focus:border-white/60"
          />
          {error && <p className="text-center text-sm font-bold text-[#ff9b93]">{error}</p>}
          <button
            type="submit"
            disabled={busy || code.length < 4}
            className="w-full rounded-2xl bg-[#1f8a3b] py-4 text-base font-extrabold disabled:opacity-40"
          >
            {busy ? "Comprobando..." : "Entrar"}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#aeb5d0]">
          ¿No tienes código? Pídeselo a tu administrador.
        </p>
        <Link href={backHref} className="mt-3 text-center text-sm font-bold text-white/80 underline">
          {backLabel}
        </Link>
      </div>
    </main>
  );
}
