import { NextResponse } from "next/server";

import { requireAdmin } from "@/lib/auth";
import { CODE_PATTERN, CODE_RULE_MSG, normalizeCode } from "@/lib/contrato-access";
import { dbConnect } from "@/lib/mongodb";
import ContratoCode from "@/lib/models/ContratoCode";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  await requireAdmin();
  await dbConnect();

  const { id } = await context.params;
  const doc = await ContratoCode.findById(id);
  if (!doc) {
    return NextResponse.json({ error: "Código no encontrado." }, { status: 404 });
  }

  const body = await request.json().catch(() => ({}));

  if (typeof body.active === "boolean") doc.active = body.active;
  if (body.fullName !== undefined) {
    const fullName = String(body.fullName).trim();
    if (!fullName) {
      return NextResponse.json({ error: "El nombre no puede estar vacío." }, { status: 400 });
    }
    doc.fullName = fullName;
  }
  if (body.dni !== undefined) {
    const dni = String(body.dni).trim().toUpperCase();
    if (!dni) {
      return NextResponse.json({ error: "El DNI/NIE no puede estar vacío." }, { status: 400 });
    }
    doc.dni = dni;
  }
  if (body.code !== undefined) {
    const code = normalizeCode(body.code);
    if (!CODE_PATTERN.test(code)) {
      return NextResponse.json({ error: CODE_RULE_MSG }, { status: 400 });
    }
    if (code !== doc.code && (await ContratoCode.exists({ code }))) {
      return NextResponse.json({ error: "Ese código ya existe." }, { status: 409 });
    }
    doc.code = code;
  }

  await doc.save();
  return NextResponse.json(doc.toObject());
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  await requireAdmin();
  await dbConnect();

  const { id } = await context.params;
  await ContratoCode.findByIdAndDelete(id);
  return NextResponse.json({ ok: true });
}
