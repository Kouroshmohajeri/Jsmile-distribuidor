import type { Metadata } from "next";

import { getContratoAgent } from "@/lib/contrato-access";
import ContratoAccess from "./ContratoAccess";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Toma de datos · jsmile Distribuidor",
  description: "Rellena la toma de datos, firma en el móvil y descarga el PDF.",
};

export default async function ContratoPage() {
  const agent = await getContratoAgent();

  return <ContratoAccess initialAgent={agent} />;
}
