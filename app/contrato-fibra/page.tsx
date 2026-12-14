import type { Metadata } from "next";

import { getContratoAgent } from "@/lib/contrato-access";
import FibraAccess from "./FibraAccess";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Toma de datos fibra y móvil · jsmile Distribuidor",
  description: "Toma de datos de fibra y líneas móviles, con firma en el móvil y PDF.",
};

export default async function ContratoFibraPage() {
  const agent = await getContratoAgent();

  return <FibraAccess initialAgent={agent} />;
}
