"use client";

import { useState } from "react";

import CodeGate from "../contrato/CodeGate";
import FibraForm from "./FibraForm";

type Agent = { fullName: string; dni: string };

/** Code screen or form, without reloading the page. Uses the same comercial codes as /contrato. */
export default function FibraAccess({ initialAgent }: { initialAgent: Agent | null }) {
  const [agent, setAgent] = useState<Agent | null>(initialAgent);

  if (!agent) {
    return (
      <CodeGate
        onUnlock={setAgent}
        subtitle="Fibra y móvil"
        backHref="/dashboard"
        backLabel="Volver al panel"
      />
    );
  }

  return <FibraForm agente={agent.fullName} dniComercial={agent.dni} onLock={() => setAgent(null)} />;
}
