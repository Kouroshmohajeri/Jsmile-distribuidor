import crypto from "crypto";
import { cookies } from "next/headers";

import { dbConnect } from "./mongodb";
import ContratoCode from "./models/ContratoCode";

export const CONTRATO_COOKIE = "jsmile_contrato";
/** How long a device stays unlocked after entering the code. */
export const CONTRATO_SESSION_SECONDS = 60 * 60 * 12;

type AccessPayload = { id: string; exp: number };

function getSecret() {
  const secret = process.env.SHARE_SECRET;
  if (!secret) throw new Error("Missing SHARE_SECRET");
  return `contrato:${secret}`;
}

function sign(value: string) {
  return crypto.createHmac("sha256", getSecret()).update(value).digest("base64url");
}

export function createAccessToken(id: string) {
  const payload: AccessPayload = {
    id,
    exp: Date.now() + CONTRATO_SESSION_SECONDS * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${encoded}.${sign(encoded)}`;
}

function verifyAccessToken(token: string): AccessPayload | null {
  try {
    const [encoded, signature] = token.split(".");
    if (!encoded || !signature) return null;
    const expected = sign(encoded);
    if (
      signature.length !== expected.length ||
      !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
    ) {
      return null;
    }
    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as AccessPayload;
    if (!payload.id || !payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

export type ContratoAgent = { fullName: string; dni: string };

/**
 * The comercial unlocked on this device, or null. The code is re-checked in
 * the database every time, so disabling or deleting it locks the page at once.
 */
export async function getContratoAgent(): Promise<ContratoAgent | null> {
  const token = (await cookies()).get(CONTRATO_COOKIE)?.value;
  if (!token) return null;
  const payload = verifyAccessToken(token);
  if (!payload) return null;

  await dbConnect();
  const code = await ContratoCode.findById(payload.id).lean();
  if (!code || !code.active) return null;
  return { fullName: code.fullName, dni: code.dni };
}

/** Codes are numbers only, 4 to 6 digits. */
export const CODE_PATTERN = /^\d{4,6}$/;
export const CODE_RULE_MSG = "El código debe tener entre 4 y 6 números.";

/** Random 6-digit code (leading zeros allowed). */
export function generateCode() {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
}

export function normalizeCode(value: unknown) {
  return String(value ?? "").replace(/\D/g, "");
}
