import { after, NextResponse } from "next/server";

import {
  CONTRATO_COOKIE,
  CONTRATO_SESSION_SECONDS,
  createAccessToken,
  normalizeCode,
} from "@/lib/contrato-access";
import { dbConnect } from "@/lib/mongodb";
import ContratoCode from "@/lib/models/ContratoCode";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Simple brute-force brake: 8 wrong codes per IP every 15 minutes.
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS = 8;
const fails = new Map<string, { count: number; reset: number }>();

function clientIp(request: Request) {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}

export async function POST(request: Request) {
  const ip = clientIp(request);
  const now = Date.now();
  const entry = fails.get(ip);
  if (entry && entry.reset > now && entry.count >= MAX_FAILS) {
    return NextResponse.json(
      { error: "Demasiados intentos. Espera unos minutos y vuelve a probar." },
      { status: 429 },
    );
  }

  const body = await request.json().catch(() => ({}));
  const code = normalizeCode(body.code);

  await dbConnect();
  const found = code
    ? await ContratoCode.findOne({ code, active: true })
        .select("_id fullName dni")
        .lean()
    : null;

  if (!found) {
    const current = entry && entry.reset > now ? entry : { count: 0, reset: now + WINDOW_MS };
    current.count += 1;
    fails.set(ip, current);
    return NextResponse.json({ error: "Código no válido." }, { status: 401 });
  }

  fails.delete(ip);
  // Don't make the comercial wait for this write.
  after(() =>
    ContratoCode.updateOne({ _id: found._id }, { lastUsedAt: new Date() }).catch(
      (err) => console.error("lastUsedAt update failed", err),
    ),
  );

  const response = NextResponse.json({ fullName: found.fullName, dni: found.dni });
  response.cookies.set(CONTRATO_COOKIE, createAccessToken(found._id.toString()), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: CONTRATO_SESSION_SECONDS,
  });
  return response;
}

/** "Cambiar comercial": lock the page again on this device. */
export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(CONTRATO_COOKIE, "", { path: "/", maxAge: 0 });
  return response;
}
