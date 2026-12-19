import { NextResponse } from "next/server";

import { getContratoAgent } from "@/lib/contrato-access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LIKES_ADDRESS_URL = "https://api.likestelecom.com/coverage/address";

type LikesAddress = { address: string; gescal: string };

/**
 * Address lookup in Likes Telecom's coverage catalogue (public endpoint).
 * Only comerciales with a valid access code can use it.
 */
export async function GET(request: Request) {
  if (!(await getContratoAgent())) {
    return NextResponse.json({ error: "Introduce tu código de comercial." }, { status: 401 });
  }

  const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 4) {
    return NextResponse.json({ error: "Escribe la calle, el número y el municipio." }, { status: 400 });
  }

  try {
    const res = await fetch(`${LIKES_ADDRESS_URL}?label=${encodeURIComponent(q.slice(0, 200))}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) {
      console.error("Likes coverage/address", res.status, await res.text().catch(() => ""));
      return NextResponse.json(
        { error: "Likes Telecom no ha respondido bien. Prueba otra vez en unos segundos." },
        { status: 502 },
      );
    }
    const data = (await res.json()) as { sessionId?: string; items?: LikesAddress[] };
    const items = (data.items ?? [])
      .filter((i) => i && typeof i.address === "string" && typeof i.gescal === "string")
      .map((i) => ({ address: i.address.replace(/\s+/g, " ").trim(), gescal: i.gescal }));
    return NextResponse.json({ sessionId: data.sessionId ?? null, items });
  } catch (err) {
    console.error("Likes coverage/address failed", err);
    return NextResponse.json(
      { error: "No se pudo conectar con Likes Telecom. Revisa la conexión y vuelve a probar." },
      { status: 504 },
    );
  }
}
