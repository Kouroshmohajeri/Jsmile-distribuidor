import type { Metadata } from "next";

import { getContratoAgent } from "@/lib/contrato-access";
import CoberturaAccess from "./CoberturaAccess";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cobertura · jsmile Distribuidor",
  description: "Consulta de cobertura por dirección con Likes Telecom.",
};

export default async function CoberturaPage() {
  const agent = await getContratoAgent();

  return <CoberturaAccess initialAgent={agent} />;
}
