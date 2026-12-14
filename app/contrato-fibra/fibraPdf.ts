/**
 * Builds the fibra / móvil "Toma de datos" PDF from strips of the paper form
 * (public/assets/contrato-fibra-plantilla.jpg, 1024 x 1536):
 *
 *   header + client data · IBAN row (drawn here) · address · services ·
 *   one mobile-line block per line · observations / amounts / documents / signatures
 *
 * The "Contrato energía" and "Alta alarma" boxes of the paper form are left out.
 * When the lines don't fit on one A4 page, more pages are added.
 * All coordinates are template pixels.
 */

export const FIBRA_TEMPLATE_SRC = "/assets/contrato-fibra-plantilla.jpg";

const W = 1024;
const H = 1536;
const SCALE = 2;
const INK = "#0b1a6e";
const BOX_INK = "rgb(18, 22, 100)";
const LABEL_INK = "rgb(22, 28, 92)";
const FONT = "Arial, Helvetica, sans-serif";

export const MARCAS = ["LOWI", "O2", "WIBE", "FINETWORK", "VODAFONE", "ORANGE", "OTRO"] as const;
export type Marca = (typeof MARCAS)[number];
export type TipoLinea = "alta" | "prepago" | "pospago";

export type LineaMovil = {
  tarifa: string;
  tipo: TipoLinea | "";
  numeroPortabilidad: string;
  operadorDonante: string;
  icc: string;
  numeracionSim: string;
  precio: string;
};

export type FibraData = {
  agente: string;
  nombre: string;
  nif: string;
  nacionalidad: string;
  fechaNacimiento: string; // dd/mm/yyyy
  telefono1: string;
  telefono2: string;
  email: string;
  ibanCheck: string;
  ccc: string; // 20 digits
  direccion: string;
  cp: string;
  poblacion: string;
  provincia: string;
  velocidadFibra: string;
  marca: Marca | "";
  marcaOtro: string;
  lineas: LineaMovil[];
  observaciones: string;
  fecha: string; // dd/mm/yyyy
  alta: string;
  cuotaMensual: string;
  docs: { dni: boolean; iban: boolean; factura: boolean; consentimiento: boolean };
  firmaCliente: string | null;
  dniCliente: string;
  firmaComercial: string | null;
  dniComercial: string;
};

/* ---------- layout ---------- */

/** Source strips of the template: [top, bottom). */
const STRIP = {
  header: [0, 390], // logo, agente, client data up to e-mail
  headerCont: [0, 165], // logo + title only, for extra pages
  address: [425, 548],
  services: [548, 644], // "3. Servicios contratados", fibra speed, brand
  line: [644, 769], // one mobile line block
  bottom: [1152, 1525], // observations → signatures (box bottom edge drawn in code)
  footer: [1529, 1536], // page frame bottom edge
  filler: [548, 549], // blank row with the side frame
} as const;
const IBAN_ROW_H = 58;
const PAGE_END = STRIP.footer[0];

type Segment =
  | { kind: "strip"; strip: keyof typeof STRIP; y: number }
  | { kind: "iban"; y: number }
  | { kind: "line"; index: number; y: number };

type Page = Segment[];
type DistOmitY<T> = T extends unknown ? Omit<T, "y"> : never;

function paginate(lineCount: number): Page[] {
  const pages: Page[] = [];
  let page: Page = [];
  let y = 0;
  const h = (s: keyof typeof STRIP) => STRIP[s][1] - STRIP[s][0];

  const place = (seg: DistOmitY<Segment>, height: number) => {
    if (y + height > PAGE_END) {
      pages.push(page);
      page = [{ kind: "strip", strip: "headerCont", y: 0 }];
      y = h("headerCont");
    }
    page.push({ ...seg, y } as Segment);
    y += height;
  };

  place({ kind: "strip", strip: "header" }, h("header"));
  place({ kind: "iban" }, IBAN_ROW_H);
  place({ kind: "strip", strip: "address" }, h("address"));
  place({ kind: "strip", strip: "services" }, h("services"));
  for (let i = 0; i < lineCount; i++) place({ kind: "line", index: i }, h("line"));
  place({ kind: "strip", strip: "bottom" }, h("bottom"));
  pages.push(page);
  return pages;
}

/* ---------- drawing helpers ---------- */

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`No se pudo cargar ${src}`));
    img.src = src;
  });
}

function splitDate(value: string) {
  const [d = "", m = "", y = ""] = value ? value.split("/") : [];
  return { d, m, y };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function makePen(ctx: CanvasRenderingContext2D) {
  const text = (
    value: string,
    x: number,
    y: number,
    maxWidth: number,
    size = 17,
    align: CanvasTextAlign = "left",
    weight = 600,
  ) => {
    const v = (value ?? "").trim();
    if (!v) return;
    let s = size;
    ctx.font = `${weight} ${s}px ${FONT}`;
    while (ctx.measureText(v).width > maxWidth && s > 8) {
      s -= 0.5;
      ctx.font = `${weight} ${s}px ${FONT}`;
    }
    ctx.fillStyle = INK;
    ctx.textAlign = align;
    ctx.textBaseline = "alphabetic";
    ctx.fillText(v, x, y);
    ctx.textAlign = "left";
  };

  const boxes = (chars: string, edges: number[], cy: number, size = 18) => {
    ctx.fillStyle = INK;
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
    ctx.strokeStyle = INK;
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

  const dot = (cx: number, cy: number, r: number) => {
    ctx.save();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const ring = (cx: number, cy: number, rx: number, ry: number) => {
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, -0.04, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };

  const signature = async (dataUrl: string | null, x0: number, y0: number, x1: number, y1: number) => {
    if (!dataUrl) return;
    const img = await loadImage(dataUrl);
    const bw = x1 - x0;
    const bh = y1 - y0;
    const s = Math.min(bw / img.width, bh / img.height);
    const w = img.width * s;
    const h = img.height * s;
    ctx.drawImage(img, x0 + (bw - w) / 2, y0 + (bh - h) / 2, w, h);
  };

  return { text, boxes, check, dot, ring, signature };
}

function wrap(ctx: CanvasRenderingContext2D, value: string, widths: number[], font: string) {
  ctx.font = font;
  const words = value.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const max = widths[Math.min(lines.length, widths.length - 1)];
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= max || !line) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  if (lines.length > widths.length) {
    lines.length = widths.length;
    lines[widths.length - 1] = `${lines[widths.length - 1].replace(/\s*\S*$/, "")}…`;
  }
  return lines;
}

/* ---------- sections ---------- */

/** IBAN row drawn in place of the paper's BANCO / SUCURSAL / DC / CTA lines. */
const IBAN_GROUPS = (() => {
  const box = 30;
  const gap = 22;
  let x = 104;
  const es = { x0: x, esEnd: x + 44, edges: [x + 44, x + 44 + box, x + 44 + box * 2] };
  x = es.edges[2] + gap;
  const group = (n: number, label: string) => {
    const edges = Array.from({ length: n + 1 }, (_, i) => x + i * box);
    const g = { label, edges };
    x = edges[n] + gap;
    return g;
  };
  return {
    es,
    banco: group(4, "Banco"),
    sucursal: group(4, "Sucursal"),
    dc: group(2, "DC"),
    cta: group(10, "CTA"),
  };
})();

function drawIbanRow(ctx: CanvasRenderingContext2D, y: number) {
  const top = y + 20;
  const h = 28;
  ctx.save();
  ctx.fillStyle = LABEL_INK;
  ctx.font = `500 15px ${FONT}`;
  ctx.textBaseline = "middle";
  ctx.fillText("IBAN", 38, top + h / 2);

  ctx.strokeStyle = BOX_INK;
  ctx.lineWidth = 1.6;
  const group = (edges: number[], x0 = edges[0]) => {
    const x1 = edges[edges.length - 1];
    roundRect(ctx, x0, top, x1 - x0, h, 5);
    ctx.stroke();
    ctx.beginPath();
    for (const e of edges.slice(x0 === edges[0] ? 1 : 0, -1)) {
      ctx.moveTo(e, top);
      ctx.lineTo(e, top + h);
    }
    ctx.stroke();
  };
  const { es, banco, sucursal, dc, cta } = IBAN_GROUPS;
  group(es.edges, es.x0);
  ctx.fillStyle = LABEL_INK;
  ctx.font = `700 16px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillText("ES", (es.x0 + es.esEnd) / 2, top + h / 2 + 1);
  ctx.font = `500 12px ${FONT}`;
  ctx.textAlign = "left";
  for (const g of [banco, sucursal, dc, cta]) {
    group(g.edges);
    ctx.fillText(g.label, g.edges[0] + 2, y + 10);
  }
  ctx.restore();
}

function fillIban(pen: ReturnType<typeof makePen>, d: FibraData, y: number) {
  const cy = y + 20 + 14;
  const { es, banco, sucursal, dc, cta } = IBAN_GROUPS;
  const ccc = d.ccc.replace(/\D/g, "");
  pen.boxes(d.ibanCheck.replace(/\D/g, "").slice(0, 2), es.edges, cy);
  pen.boxes(ccc.slice(0, 4), banco.edges, cy);
  pen.boxes(ccc.slice(4, 8), sucursal.edges, cy);
  pen.boxes(ccc.slice(8, 10), dc.edges, cy);
  pen.boxes(ccc.slice(10, 20), cta.edges, cy);
}

const MARCA_POS: Record<Marca, [number, number]> = {
  LOWI: [505, 532],
  O2: [567, 581],
  WIBE: [617, 643],
  FINETWORK: [678, 740],
  VODAFONE: [768, 827],
  ORANGE: [855, 900],
  OTRO: [928, 958],
};

const fmtMoney = (v: string) => v.trim().replace(".", ",");

/* ---------- render ---------- */

export async function renderFibra(data: FibraData): Promise<HTMLCanvasElement[]> {
  const template = await loadImage(FIBRA_TEMPLATE_SRC);
  const pages = paginate(data.lineas.length);
  const canvases: HTMLCanvasElement[] = [];

  for (const page of pages) {
    const canvas = document.createElement("canvas");
    canvas.width = W * SCALE;
    canvas.height = H * SCALE;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas no disponible");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.scale(SCALE, SCALE);
    const pen = makePen(ctx);

    const blit = (strip: keyof typeof STRIP, y: number, height?: number) => {
      const [s0, s1] = STRIP[strip];
      ctx.drawImage(template, 0, s0, W, s1 - s0, 0, y, W, height ?? s1 - s0);
    };

    // Blank paper with the page frame, then the strips on top.
    blit("filler", 0, PAGE_END);
    blit("footer", PAGE_END);

    for (const seg of page) {
      if (seg.kind === "iban") {
        drawIbanRow(ctx, seg.y);
        fillIban(pen, data, seg.y);
        continue;
      }
      if (seg.kind === "line") {
        blit("line", seg.y);
        const dy = seg.y - STRIP.line[0];
        const l = data.lineas[seg.index];
        pen.text(l.tarifa, 143, 677 + dy, 192);
        if (l.tipo === "alta") pen.dot(468, 672 + dy, 5.5);
        if (l.tipo === "prepago") pen.dot(611.5, 672 + dy, 5.5);
        if (l.tipo === "pospago") pen.dot(763.5, 672 + dy, 5.5);
        pen.text(l.numeroPortabilidad, 243, 701 + dy, 230, 16);
        pen.text(l.operadorDonante, 619, 700 + dy, 208, 16);
        pen.text(l.icc, 395, 725 + dy, 432, 16);
        pen.text(l.numeracionSim, 211, 750 + dy, 615, 16);
        if (l.precio.trim()) pen.text(fmtMoney(l.precio), 946, 711 + dy, 70, 22, "right", 700);
        continue;
      }

      blit(seg.strip, seg.y);
      const dy = seg.y - STRIP[seg.strip][0];

      if (seg.strip === "header") {
        pen.text(data.agente, 768, 183, 218, 16);
        pen.text(data.nombre, 186, 253, 798);
        pen.text(data.nif.toUpperCase(), 111, 293, 208);
        pen.text(data.nacionalidad, 456, 293, 193);
        const nac = splitDate(data.fechaNacimiento);
        pen.text(nac.d, 834, 293, 36, 16, "center");
        pen.text(nac.m, 891, 293, 36, 16, "center");
        pen.text(nac.y, 959, 293, 54, 16, "center");
        pen.text(data.telefono1, 240, 330, 236);
        pen.text(data.telefono2, 715, 330, 270);
        pen.text(data.email, 181, 369, 803);
      }

      if (seg.strip === "address") {
        pen.text(data.direccion, 188, 494 + dy, 796);
        pen.text(data.cp, 112, 533 + dy, 121);
        pen.text(data.poblacion, 355, 533 + dy, 255);
        pen.text(data.provincia, 709, 533 + dy, 275);
      }

      if (seg.strip === "services") {
        pen.text(data.velocidadFibra, 163, 632 + dy, 168);
        if (data.marca) {
          const [x0, x1] = MARCA_POS[data.marca];
          pen.ring((x0 + x1) / 2, 623.5 + dy, (x1 - x0) / 2 + 9, 11);
          if (data.marca === "OTRO" && data.marcaOtro.trim()) {
            pen.text(`Otro: ${data.marcaOtro}`, 972, 608 + dy, 300, 12, "right", 600);
          }
        }
      }

      if (seg.strip === "bottom") {
        const obs = wrap(ctx, data.observaciones, [765, 895], `500 13px ${FONT}`);
        ctx.fillStyle = INK;
        ctx.font = `500 13px ${FONT}`;
        if (obs[0]) ctx.fillText(obs[0], 190, 1194 + dy);
        if (obs[1]) ctx.fillText(obs[1], 60, 1213 + dy);

        const f = splitDate(data.fecha);
        pen.text(f.d, 110.5, 1264 + dy, 40, 16, "center");
        pen.text(f.m, 175, 1264 + dy, 38, 16, "center");
        pen.text(f.y, 244.5, 1264 + dy, 50, 16, "center");
        await pen.signature(data.firmaCliente, 140, 1281 + dy, 440, 1306 + dy);

        if (data.alta.trim()) pen.text(fmtMoney(data.alta), 946, 1268 + dy, 75, 18, "right", 700);
        if (data.cuotaMensual.trim())
          pen.text(fmtMoney(data.cuotaMensual), 946, 1307 + dy, 75, 18, "right", 700);

        if (data.docs.dni) pen.check(197, 1373 + dy, 18);
        if (data.docs.iban) pen.check(371, 1373 + dy, 18);
        if (data.docs.factura) pen.check(553, 1373 + dy, 18);
        if (data.docs.consentimiento) pen.check(787, 1373 + dy, 18);

        await pen.signature(data.firmaCliente, 64, 1463 + dy, 438, 1492 + dy);
        pen.text(data.dniCliente.toUpperCase(), 97, 1510 + dy, 258, 16);
        await pen.signature(data.firmaComercial, 542, 1463 + dy, 931, 1492 + dy);

        // Close the "5. Firmas" box: on paper it runs into the page frame.
        const by = 1525 + dy;
        ctx.save();
        ctx.fillStyle = "#fefefe";
        ctx.fillRect(12, by, 1000, 6);
        ctx.strokeStyle = "rgba(30, 36, 120, 0.85)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(33.5, by - 12);
        ctx.lineTo(33.5, by - 2);
        ctx.arcTo(33.5, by + 4, 40, by + 4, 6);
        ctx.lineTo(975, by + 4);
        ctx.arcTo(981, by + 4, 981, by - 2, 6);
        ctx.lineTo(981, by - 12);
        ctx.stroke();
        ctx.restore();
        pen.text(data.dniComercial.toUpperCase(), 573, 1510 + dy, 280, 16);
      }
    }

    if (pages.length > 1) {
      ctx.fillStyle = "rgba(18,22,100,0.55)";
      ctx.font = `600 11px ${FONT}`;
      ctx.textAlign = "right";
      ctx.fillText(`Página ${canvases.length + 1} de ${pages.length}`, 1000, 1522);
      ctx.textAlign = "left";
    }

    canvases.push(canvas);
  }

  return canvases;
}

/** A4 PDF with one JPEG per page. */
export async function canvasesToPdf(canvases: HTMLCanvasElement[]): Promise<Blob> {
  const jpegs: { bytes: Uint8Array; w: number; h: number }[] = [];
  for (const c of canvases) {
    const blob = await new Promise<Blob>((resolve, reject) =>
      c.toBlob((b) => (b ? resolve(b) : reject(new Error("No se pudo crear la imagen"))), "image/jpeg", 0.9),
    );
    jpegs.push({ bytes: new Uint8Array(await blob.arrayBuffer()), w: c.width, h: c.height });
  }

  const pageW = 595.28;
  const pageH = 841.89;
  const margin = 18;
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (chunk: string | Uint8Array) => {
    const bytes = typeof chunk === "string" ? enc.encode(chunk) : chunk;
    parts.push(bytes);
    length += bytes.length;
  };
  const obj = (n: number, body: (string | Uint8Array)[]) => {
    offsets[n] = length;
    push(`${n} 0 obj\n`);
    for (const piece of body) push(piece);
    push("\nendobj\n");
  };

  const n = jpegs.length;
  // 1 catalog, 2 pages, then per page: page, image, content
  const pageObj = (i: number) => 3 + i * 3;
  push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  obj(1, ["<< /Type /Catalog /Pages 2 0 R >>"]);
  obj(2, [
    `<< /Type /Pages /Kids [${Array.from({ length: n }, (_, i) => `${pageObj(i)} 0 R`).join(" ")}] /Count ${n} >>`,
  ]);
  jpegs.forEach((img, i) => {
    const p = pageObj(i);
    const s = Math.min((pageW - margin * 2) / img.w, (pageH - margin * 2) / img.h);
    const w = img.w * s;
    const h = img.h * s;
    const x = (pageW - w) / 2;
    const y = (pageH - h) / 2;
    const content = `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im0 Do Q`;
    obj(p, [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 ${p + 1} 0 R >> >> /Contents ${p + 2} 0 R >>`,
    ]);
    obj(p + 1, [
      `<< /Type /XObject /Subtype /Image /Width ${img.w} /Height ${img.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.bytes.length} >>\nstream\n`,
      img.bytes,
      "\nendstream",
    ]);
    obj(p + 2, [`<< /Length ${content.length} >>\nstream\n${content}\nendstream`]);
  });

  const size = 3 + n * 3;
  const xrefStart = length;
  let xref = `xref\n0 ${size}\n0000000000 65535 f \n`;
  for (let i = 1; i < size; i++) xref += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  push(xref);
  push(`trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);

  return new Blob(parts as BlobPart[], { type: "application/pdf" });
}
