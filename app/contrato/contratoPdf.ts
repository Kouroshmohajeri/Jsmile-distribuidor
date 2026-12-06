/**
 * Draws the filled-in data onto the paper template (public/assets/contrato-plantilla.png)
 * and wraps the result in a one-page A4 PDF. No PDF library needed: the page is a
 * single JPEG, so the PDF is written by hand.
 *
 * All coordinates below are in template pixels (template is 1024 x 1536).
 */

export const TEMPLATE_SRC = "/assets/contrato-plantilla.png";
const TEMPLATE_W = 1024;
const TEMPLATE_H = 1536;
/** Render at 2x so the typed text stays sharp when printed. */
const SCALE = 2;

const INK = "#0b1a6e";
const FONT = "Arial, Helvetica, sans-serif";

export type Servicio = "luz" | "gas" | "luzGas";

export type ContratoData = {
  agente: string;
  nombre: string;
  nif: string;
  nacionalidad: string;
  fechaNacimiento: string; // dd/mm/yyyy
  telefono1: string;
  telefono2: string;
  email: string;
  /** The 2 IBAN check digits that go after "ES". */
  ibanCheck: string;
  /** 20 digits: banco(4) sucursal(4) dc(2) cuenta(10) */
  ccc: string;
  direccion: string;
  cp: string;
  poblacion: string;
  provincia: string;
  servicio: Servicio | "";
  packHogar: boolean;
  packGas: boolean;
  companiaActual: string;
  nombrePack: string;
  /** Gift card numbers, 20 digits each: one per row. */
  tarjeta1: string;
  tarjeta2: string;
  docs: {
    dni: boolean;
    factura: boolean;
    iban: boolean;
    consentimiento: boolean;
    firma: boolean;
  };
  observaciones: string;
  fecha: string; // dd/mm/yyyy
  firmaCliente: string | null; // PNG data URL
  dniCliente: string;
  firmaComercial: string | null;
  dniComercial: string;
};

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`No se pudo cargar ${src}`));
    img.src = src;
  });
}

/** "dd/mm/yyyy" -> parts. */
function splitDate(value: string) {
  const [d = "", m = "", y = ""] = value ? value.split("/") : [];
  return { d, m, y };
}

const BOX_INK = "rgb(18, 22, 100)";
const PAPER = "#fefefe";

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Adjust the printed template: IBAN gets 2 check-digit boxes after "ES",
 * the gift-card rows get 20 boxes each, and the "Importe" box is removed.
 */
function adjustTemplate(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.fillStyle = PAPER;
  ctx.strokeStyle = BOX_INK;
  ctx.lineWidth = 2;

  // IBAN: [ES|_|_]
  ctx.fillRect(100, 387, 104, 47);
  roundRect(ctx, 104, 396, 96, 30, 5);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(146, 396);
  ctx.lineTo(146, 426);
  ctx.moveTo(173, 396);
  ctx.lineTo(173, 426);
  ctx.stroke();
  ctx.fillStyle = BOX_INK;
  ctx.font = `800 21px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("ES", 125, 412);

  // Gift cards: 2 rows x 20 boxes
  ctx.fillStyle = PAPER;
  ctx.fillRect(102, 890, 820, 84);
  for (const top of [897, 937]) {
    for (let i = 0; i < 20; i++) {
      roundRect(ctx, GIFT_X0 + i * GIFT_PITCH, top, GIFT_PITCH - 5, 30, 5);
      ctx.stroke();
    }
  }

  // Remove "Importe" label + box
  ctx.fillRect(690, 838, 303, 54);
  ctx.restore();
}

const GIFT_X0 = 110;
const GIFT_PITCH = 40.25;

export async function renderContrato(data: ContratoData) {
  const template = await loadImage(TEMPLATE_SRC);
  const canvas = document.createElement("canvas");
  canvas.width = TEMPLATE_W * SCALE;
  canvas.height = TEMPLATE_H * SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas no disponible");

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(template, 0, 0, canvas.width, canvas.height);
  ctx.scale(SCALE, SCALE);
  adjustTemplate(ctx);
  ctx.fillStyle = INK;
  ctx.strokeStyle = INK;
  ctx.textBaseline = "alphabetic";

  /** Write text on a line, shrinking it if it doesn't fit. */
  const text = (
    value: string,
    x: number,
    y: number,
    maxWidth: number,
    size = 17,
    align: CanvasTextAlign = "left",
    weight = 600,
  ) => {
    const v = value.trim();
    if (!v) return;
    let s = size;
    ctx.font = `${weight} ${s}px ${FONT}`;
    while (ctx.measureText(v).width > maxWidth && s > 8) {
      s -= 0.5;
      ctx.font = `${weight} ${s}px ${FONT}`;
    }
    ctx.textAlign = align;
    ctx.fillText(v, x, y);
    ctx.textAlign = "left";
  };

  /** One character centred in each box. */
  const boxes = (chars: string, edges: number[], cy: number, size = 19) => {
    ctx.font = `700 ${size}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < edges.length - 1 && i < chars.length; i++) {
      ctx.fillText(chars[i], (edges[i] + edges[i + 1]) / 2, cy + 1);
    }
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  };

  const check = (cx: number, cy: number, size: number) => {
    const h = size / 2;
    ctx.save();
    ctx.lineWidth = Math.max(2.5, size / 8);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(cx - h * 0.7, cy + h * 0.05);
    ctx.lineTo(cx - h * 0.15, cy + h * 0.6);
    ctx.lineTo(cx + h * 0.8, cy - h * 0.65);
    ctx.stroke();
    ctx.restore();
  };

  const signature = async (
    dataUrl: string | null,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ) => {
    if (!dataUrl) return;
    const img = await loadImage(dataUrl);
    const bw = x1 - x0;
    const bh = y1 - y0;
    const s = Math.min(bw / img.width, bh / img.height);
    const w = img.width * s;
    const h = img.height * s;
    ctx.drawImage(img, x0 + (bw - w) / 2, y0 + (bh - h) / 2, w, h);
  };

  // Agente comercial
  text(data.agente, 770, 181, 216, 16);

  // 1. Datos del cliente
  text(data.nombre, 186, 245, 798);
  text(data.nif.toUpperCase(), 111, 283, 218);
  text(data.nacionalidad, 458, 283, 198);
  const nac = splitDate(data.fechaNacimiento);
  text(nac.d, 837, 283, 34, 16, "center");
  text(nac.m, 892, 283, 34, 16, "center");
  text(nac.y, 960, 283, 58, 16, "center");
  text(data.telefono1, 241, 315, 236);
  text(data.telefono2, 715, 315, 270);
  text(data.email, 186, 349, 798);

  // IBAN (banco / sucursal / DC / cuenta)
  const ccc = data.ccc.replace(/\D/g, "");
  boxes(data.ibanCheck.replace(/\D/g, "").slice(0, 2), [146, 173, 200], 411);
  boxes(ccc.slice(0, 4), [208, 239, 268, 298, 329], 411);
  boxes(ccc.slice(4, 8), [368, 400, 430, 461, 493], 411);
  boxes(ccc.slice(8, 10), [532, 564, 595], 411);
  boxes(
    ccc.slice(10, 20),
    [645, 678, 710, 741, 774, 806, 838, 870, 902, 934, 966],
    411,
  );

  // 2. Dirección
  text(data.direccion, 193, 510, 794);
  text(data.cp, 116, 542, 124);
  text(data.poblacion, 362, 542, 246);
  text(data.provincia, 718, 542, 268);

  // 3. Servicio
  if (data.servicio === "luz") check(100, 632, 28);
  if (data.servicio === "gas") check(354, 632, 28);
  if (data.servicio === "luzGas") check(613, 632, 28);
  if (data.packHogar) check(100, 686, 28);
  if (data.packGas) check(540, 686, 28);

  text(data.companiaActual, 215, 775, 260);
  text(data.nombrePack, 710, 812, 260);

  // Tarjetas regalo: one 20-digit card per row
  const giftEdges = Array.from({ length: 21 }, (_, i) => GIFT_X0 - 2.5 + i * GIFT_PITCH);
  boxes(data.tarjeta1.replace(/\D/g, "").slice(0, 20), giftEdges, 912);
  boxes(data.tarjeta2.replace(/\D/g, "").slice(0, 20), giftEdges, 952);

  // 4. Documentación recibida
  if (data.docs.dni) check(198, 1055, 20);
  if (data.docs.factura) check(383, 1055, 20);
  if (data.docs.iban) check(545, 1055, 20);
  if (data.docs.consentimiento) check(761, 1055, 20);
  if (data.docs.firma) check(969, 1055, 20);

  // Observaciones (4 lines, word-wrapped)
  const obsLines = wrap(ctx, data.observaciones, 915, `500 14px ${FONT}`, 4);
  ctx.font = `500 14px ${FONT}`;
  [1134, 1152, 1173, 1192].forEach((y, i) => {
    if (obsLines[i]) ctx.fillText(obsLines[i], 54, y);
  });

  // Fecha
  const f = splitDate(data.fecha);
  text(f.d, 111, 1248, 40, 16, "center");
  text(f.m, 174, 1248, 38, 16, "center");
  text(f.y, 250, 1248, 64, 16, "center");

  // 5. Firmas
  await signature(data.firmaCliente, 64, 1404, 448, 1446);
  text(data.dniCliente.toUpperCase(), 104, 1475, 274, 16);
  await signature(data.firmaComercial, 537, 1404, 950, 1446);
  text(data.dniComercial.toUpperCase(), 580, 1475, 294, 16);

  return canvas;
}

function wrap(
  ctx: CanvasRenderingContext2D,
  value: string,
  maxWidth: number,
  font: string,
  maxLines: number,
) {
  ctx.font = font;
  const lines: string[] = [];
  for (const paragraph of value.split(/\r?\n/)) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width <= maxWidth) {
        line = next;
      } else {
        if (line) lines.push(line);
        line = word;
      }
    }
    lines.push(line);
  }
  const out = lines.filter((l, i) => l || i < lines.length - 1);
  if (out.length > maxLines) {
    out.length = maxLines;
    out[maxLines - 1] = `${out[maxLines - 1].replace(/\s*\S*$/, "")}…`;
  }
  return out;
}

/** One-page A4 PDF containing the canvas as a JPEG. */
export async function canvasToPdf(canvas: HTMLCanvasElement): Promise<Blob> {
  const jpegBlob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("No se pudo crear la imagen"))),
      "image/jpeg",
      0.9,
    ),
  );
  const jpeg = new Uint8Array(await jpegBlob.arrayBuffer());

  const pageW = 595.28;
  const pageH = 841.89;
  const margin = 18;
  const s = Math.min(
    (pageW - margin * 2) / canvas.width,
    (pageH - margin * 2) / canvas.height,
  );
  const w = canvas.width * s;
  const h = canvas.height * s;
  const x = (pageW - w) / 2;
  const y = (pageH - h) / 2;
  const content = `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im0 Do Q`;

  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (chunk: string | Uint8Array) => {
    const bytes = typeof chunk === "string" ? enc.encode(chunk) : chunk;
    parts.push(bytes);
    length += bytes.length;
  };
  const obj = (n: number, body: string | (string | Uint8Array)[]) => {
    offsets[n] = length;
    push(`${n} 0 obj\n`);
    for (const piece of Array.isArray(body) ? body : [body]) push(piece);
    push("\nendobj\n");
  };

  push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  obj(
    3,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`,
  );
  obj(4, [
    `<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
    jpeg,
    "\nendstream",
  ]);
  obj(5, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);

  const xrefStart = length;
  let xref = "xref\n0 6\n0000000000 65535 f \n";
  for (let i = 1; i <= 5; i++) {
    xref += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  push(xref);
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);

  return new Blob(parts as BlobPart[], { type: "application/pdf" });
}

/** Spanish IBAN helpers. Accepts "ES91 2100 ..." or just the 20-digit account. */
export function parseIban(input: string) {
  const clean = input.replace(/[\s-]/g, "").toUpperCase();
  const digitsOnly = /^\d+$/.test(clean);
  let ccc = "";
  if (/^ES\d{22}$/.test(clean)) ccc = clean.slice(4);
  else if (digitsOnly && clean.length === 22) ccc = clean.slice(2);
  else if (digitsOnly && clean.length === 20) ccc = clean;
  else
    return {
      ccc: clean.replace(/^ES\d{0,2}/, "").replace(/\D/g, ""),
      check: /^ES\d{2}/.test(clean) ? clean.slice(2, 4) : "",
      iban: "",
      valid: false,
    };

  const iban = `ES${ibanCheck(ccc)}${ccc}`;
  // If the user typed check digits, they must match.
  const typedCheck =
    clean.startsWith("ES") ? clean.slice(2, 4) : clean.length === 22 ? clean.slice(0, 2) : null;
  const valid = typedCheck === null ? cccValid(ccc) : typedCheck === iban.slice(2, 4);
  return { ccc, check: typedCheck ?? iban.slice(2, 4), iban, valid };
}

function ibanCheck(ccc: string) {
  // ES = 14 28, plus "00"
  const numeric = `${ccc}142800`;
  let rem = 0;
  for (const ch of numeric) rem = (rem * 10 + Number(ch)) % 97;
  return String(98 - rem).padStart(2, "0");
}

/** Spanish CCC control digits. */
function cccValid(ccc: string) {
  const weights = [1, 2, 4, 8, 5, 10, 9, 7, 3, 6];
  const dc = (digits: string) => {
    const sum = digits
      .split("")
      .reduce((acc, d, i) => acc + Number(d) * weights[i], 0);
    const r = 11 - (sum % 11);
    return r === 11 ? 0 : r === 10 ? 1 : r;
  };
  return (
    String(dc(`00${ccc.slice(0, 8)}`)) === ccc[8] &&
    String(dc(ccc.slice(10))) === ccc[9]
  );
}
