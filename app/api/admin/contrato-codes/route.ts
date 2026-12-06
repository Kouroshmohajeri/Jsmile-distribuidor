import { NextResponse } from "next/server";

import { requireAdmin } from "@/lib/auth";
import {
  CODE_PATTERN,
  CODE_RULE_MSG,
  generateCode,
  normalizeCode,
} from "@/lib/contrato-access";
import { dbConnect } from "@/lib/mongodb";
import ContratoCode from "@/lib/models/ContratoCode";

export const dynamic = "force-dynamic";

export async function GET() {
  await requireAdmin();
  await dbConnect();

  const codes = await ContratoCode.find({})
    .select("-__v")
    .sort({ active: -1, fullName: 1 })
    .lean();

  return NextResponse.json(codes);
}

export async function POST(request: Request) {
  await requireAdmin();
  await dbConnect();

  const body = await request.json().catch(() => ({}));
  const fullName = String(body.fullName || "").trim();
  const dni = String(body.dni || "")
    .trim()
    .toUpperCase();
  let code = normalizeCode(body.code);

  if (!fullName || !dni) {
    return NextResponse.json(
      { error: "Nombre completo y DNI/NIE son obligatorios." },
      { status: 400 },
    );
  }

  if (code && !CODE_PATTERN.test(code)) {
    return NextResponse.json({ error: CODE_RULE_MSG }, { status: 400 });
  }

  if (!code) {
    do code = generateCode();
    while (await ContratoCode.exists({ code }));
  } else if (await ContratoCode.exists({ code })) {
    return NextResponse.json({ error: "Ese código ya existe." }, { status: 409 });
  }

  const created = await ContratoCode.create({ code, fullName, dni });
  return NextResponse.json(created.toObject(), { status: 201 });
}
