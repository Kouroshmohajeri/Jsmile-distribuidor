"use client";

import { useEffect, useState } from "react";

export default function AiVersionSettings() {
  const [version, setVersion] = useState("");
  const [savedVersion, setSavedVersion] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const loadVersion = async () => {
    try {
      setLoading(true);

      const response = await fetch("/api/admin/ai-version", {
        method: "GET",
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to load AI version");
      }

      setVersion(data.version);
      setSavedVersion(data.version);
    } catch (error) {
      console.error(error);

      setMessage("No se pudo cargar la versión de IA.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVersion();
  }, []);

  const handleSave = async () => {
    const trimmedVersion = version.trim();

    if (!trimmedVersion) {
      setMessage("Introduce una versión.");
      return;
    }

    try {
      setSaving(true);
      setMessage("");

      const response = await fetch("/api/admin/ai-version", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          version: trimmedVersion,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to update AI version");
      }

      setVersion(data.version);
      setSavedVersion(data.version);
      setMessage("Versión de IA actualizada correctamente.");
    } catch (error) {
      console.error(error);

      setMessage(
        error instanceof Error
          ? error.message
          : "No se pudo actualizar la versión.",
      );
    } finally {
      setSaving(false);
    }
  };

  const hasChanges = version.trim() !== savedVersion;

  return (
    <section className="rounded-3xl border border-[#e4e6ec] bg-white p-5 shadow-sm sm:p-7">
      <div className="border-b border-[#eef0f3] pb-5">
        <p className="text-[10px] font-extrabold uppercase tracking-[2px] text-[#8a7b4f]">
          Configuración IA
        </p>

        <h2 className="mt-1 text-2xl font-black tracking-tight">
          Versión de Inteligencia Artificial
        </h2>

        <p className="mt-1 text-sm text-[#777b87]">
          Cambia la versión utilizada por el sistema de IA sin modificar
          variables de entorno ni hacer un nuevo deploy.
        </p>
      </div>

      <div className="mt-5 max-w-xl">
        <label
          htmlFor="ai-version"
          className="mb-2 block text-sm font-bold text-[#252938]"
        >
          AI Version
        </label>

        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            id="ai-version"
            type="text"
            value={version}
            onChange={(event) => setVersion(event.target.value)}
            disabled={loading || saving}
            placeholder="v1"
            className="w-full rounded-xl border border-[#dfe2e8] bg-white px-4 py-3 text-sm font-medium outline-none transition focus:border-[#1b2559] focus:ring-2 focus:ring-[#1b2559]/10 disabled:bg-[#f5f6f8]"
          />

          <button
            type="button"
            onClick={handleSave}
            disabled={loading || saving || !hasChanges}
            className="rounded-xl bg-[#1b2559] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#141c47] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {saving ? "Guardando..." : "Guardar"}
          </button>
        </div>

        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-xs text-[#9599a4]">
            {loading
              ? "Cargando configuración..."
              : `Versión actual: ${savedVersion || "—"}`}
          </p>

          {message && (
            <p className="text-xs font-semibold text-[#555b6e]">{message}</p>
          )}
        </div>
      </div>
    </section>
  );
}
