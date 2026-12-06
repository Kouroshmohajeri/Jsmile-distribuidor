import { NextResponse } from "next/server";
import {
  normalizeInvoiceFields,
  type InvoiceFields,
} from "@/lib/invoice-parser";
import { extractInvoice } from "@/lib/ai/invoice-extractor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILE_MB = 20;
const ALLOWED_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

export async function POST(request: Request) {
  try {
    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > MAX_FILE_MB * 1024 * 1024 + 256 * 1024) {
      return NextResponse.json(
        { error: `La factura no puede superar ${MAX_FILE_MB} MB.` },
        { status: 413 },
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { error: "No se recibió ninguna factura." },
        { status: 400 },
      );
    }

    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      return NextResponse.json(
        { error: `La factura no puede superar ${MAX_FILE_MB} MB.` },
        { status: 413 },
      );
    }

    const mimeType = file.type.toLowerCase().split(";")[0].trim();
    if (!ALLOWED_TYPES.has(mimeType)) {
      return NextResponse.json(
        {
          error: "Formato no compatible. Usa PDF, JPG, PNG, WEBP, HEIC o HEIF.",
        },
        { status: 400 },
      );
    }

    // Multipart avoids expanding the browser upload into a huge base64 JSON body.
    const bytes = new Uint8Array(await file.arrayBuffer());
    const files = [{ data: bytes, mimeType, fileName: file.name }];

    const rawFields = await extractInvoice(files);
    const normalized = normalizeInvoiceFields(
      rawFields as Partial<Record<keyof InvoiceFields, unknown>>,
    );

    // Profile is fixed by business rule, not inferred from consumption.
    normalized.fields.perfilP1 = "20";
    normalized.fields.perfilP2 = "80";
    normalized.fields.perfilP3 = "0";
    normalized.validation.profileMatches = true;

    return NextResponse.json({
      fields: normalized.fields,
      warnings: normalized.validation.warnings,
      validation: normalized.validation,
    });
  } catch (error) {
    console.error("Invoice extraction error:", error);
    const message =
      error instanceof Error
        ? error.message
        : "No se ha podido analizar la factura.";
    const clientError =
      message.includes("Formato no compatible") ||
      message.includes("No se recibió") ||
      message.includes("no puede superar") ||
      message.includes("vacío");
    return NextResponse.json(
      { error: message },
      { status: clientError ? 400 : 500 },
    );
  }
}
