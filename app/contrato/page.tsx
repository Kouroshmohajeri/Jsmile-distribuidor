import type { Metadata } from "next";

import { getContratoAgent } from "@/lib/contrato-access";
import CodeGate from "./CodeGate";
import ContratoForm from "./ContratoForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Toma de datos · jsmile Distribuidor",
  description: "Rellena la toma de datos, firma en el móvil y descarga el PDF.",
};

export default async function ContratoPage() {
  const agent = await getContratoAgent();

  if (!agent) return <CodeGate />;

  return <ContratoForm agente={agent.fullName} dniComercial={agent.dni} />;
}
