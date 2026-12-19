"use client";

import { useState } from "react";

import CodeGate from "../contrato/CodeGate";
import CoberturaClient from "./CoberturaClient";

type Agent = { fullName: string; dni: string };

/** Same comercial codes as the contrato pages. */
export default function CoberturaAccess({ initialAgent }: { initialAgent: Agent | null }) {
  const [agent, setAgent] = useState<Agent | null>(initialAgent);

  if (!agent) {
    return (
      <CodeGate
        onUnlock={setAgent}
        subtitle="Consulta de cobertura"
        backHref="/dashboard"
        backLabel="Volver al panel"
      />
    );
  }

  return <CoberturaClient agente={agent.fullName} onLock={() => setAgent(null)} />;
}
