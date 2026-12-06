"use client";

import { useState } from "react";

import CodeGate from "./CodeGate";
import ContratoForm from "./ContratoForm";

type Agent = { fullName: string; dni: string };

/** Switches between the code screen and the form without reloading the page. */
export default function ContratoAccess({ initialAgent }: { initialAgent: Agent | null }) {
  const [agent, setAgent] = useState<Agent | null>(initialAgent);

  if (!agent) return <CodeGate onUnlock={setAgent} />;

  return (
    <ContratoForm
      agente={agent.fullName}
      dniComercial={agent.dni}
      onLock={() => setAgent(null)}
    />
  );
}
