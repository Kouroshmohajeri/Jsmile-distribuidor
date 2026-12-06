"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Point = { x: number; y: number };

/**
 * Full-screen signature pad for phones. Returns a PNG data URL cropped to the
 * drawn strokes (transparent background), so it can be fitted into the
 * signature box of the template.
 */
export default function SignaturePad({
  title,
  onCancel,
  onSave,
}: {
  title: string;
  onCancel: () => void;
  onSave: (dataUrl: string) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const strokes = useRef<Point[][]>([]);
  const current = useRef<Point[] | null>(null);
  const [hasInk, setHasInk] = useState(false);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const dpr = window.devicePixelRatio || 1;
    const { width, height } = wrap.getBoundingClientRect();
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    for (const stroke of strokes.current) drawStroke(ctx, stroke);
  }, []);

  useEffect(() => {
    redraw();
    const onResize = () => redraw();
    window.addEventListener("resize", onResize);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("resize", onResize);
      document.body.style.overflow = prevOverflow;
    };
  }, [redraw]);

  const pointFrom = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = pointFrom(e);
    current.current = [p];
    strokes.current.push(current.current);
    const ctx = e.currentTarget.getContext("2d");
    if (ctx) drawStroke(ctx, current.current);
    setHasInk(true);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!current.current) return;
    e.preventDefault();
    const ctx = e.currentTarget.getContext("2d");
    const events =
      typeof e.nativeEvent.getCoalescedEvents === "function"
        ? e.nativeEvent.getCoalescedEvents()
        : [e.nativeEvent];
    const rect = e.currentTarget.getBoundingClientRect();
    for (const ev of events.length ? events : [e.nativeEvent]) {
      const p = { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
      const pts = current.current;
      const last = pts[pts.length - 1];
      if (Math.hypot(p.x - last.x, p.y - last.y) < 0.8) continue;
      pts.push(p);
      if (ctx) drawSegment(ctx, pts);
    }
  };

  const onPointerUp = () => {
    current.current = null;
  };

  const clear = () => {
    strokes.current = [];
    setHasInk(false);
    redraw();
  };

  const save = () => {
    const png = exportTrimmed(strokes.current);
    if (png) onSave(png);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#11183c] text-white">
      <div className="flex items-center justify-between gap-3 px-4 pb-3 pt-[max(12px,env(safe-area-inset-top))]">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[2.5px] text-[#aeb5d0]">
            Firma
          </p>
          <h2 className="text-lg font-extrabold">{title}</h2>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl bg-white/10 px-4 py-2 text-sm font-bold"
        >
          Cancelar
        </button>
      </div>

      <div className="relative mx-3 flex-1 overflow-hidden rounded-2xl bg-white">
        <div ref={wrapRef} className="absolute inset-0">
          <canvas
            ref={canvasRef}
            className="block touch-none select-none"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onPointerLeave={onPointerUp}
          />
        </div>
        <div className="pointer-events-none absolute inset-x-8 bottom-[28%] border-b-2 border-dashed border-[#c9cde0]" />
        {!hasInk && (
          <p className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-sm font-semibold text-[#9aa0b8]">
            Firme aquí con el dedo
            <br />
            <span className="text-xs font-normal">
              Consejo: gire el móvil en horizontal para tener más espacio
            </span>
          </p>
        )}
      </div>

      <div className="flex gap-3 px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-3">
        <button
          type="button"
          onClick={clear}
          className="flex-1 rounded-xl bg-white/10 py-3 text-sm font-bold"
        >
          Borrar
        </button>
        <button
          type="button"
          onClick={save}
          disabled={!hasInk}
          className="flex-[2] rounded-xl bg-[#1f8a3b] py-3 text-sm font-extrabold disabled:opacity-40"
        >
          Guardar firma
        </button>
      </div>
    </div>
  );
}

const INK = "#0b1a6e";
const LINE_WIDTH = 2.6;

function drawStroke(ctx: CanvasRenderingContext2D, pts: Point[]) {
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineWidth = LINE_WIDTH;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, LINE_WIDTH / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) / 2;
    const my = (pts[i].y + pts[i + 1].y) / 2;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x, last.y);
  ctx.stroke();
}

/** Draw only the newest piece of the stroke while the finger moves. */
function drawSegment(ctx: CanvasRenderingContext2D, pts: Point[]) {
  const n = pts.length;
  if (n < 2) return;
  ctx.strokeStyle = INK;
  ctx.lineWidth = LINE_WIDTH;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (n === 2) {
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.lineTo(pts[1].x, pts[1].y);
  } else {
    const a = pts[n - 3];
    const b = pts[n - 2];
    const c = pts[n - 1];
    ctx.moveTo((a.x + b.x) / 2, (a.y + b.y) / 2);
    ctx.quadraticCurveTo(b.x, b.y, (b.x + c.x) / 2, (b.y + c.y) / 2);
  }
  ctx.stroke();
}

/** Re-render strokes at 3x into a canvas cropped to their bounding box. */
function exportTrimmed(strokes: Point[][]): string | null {
  const all = strokes.flat();
  if (!all.length) return null;
  const pad = LINE_WIDTH * 2;
  const minX = Math.min(...all.map((p) => p.x)) - pad;
  const minY = Math.min(...all.map((p) => p.y)) - pad;
  const maxX = Math.max(...all.map((p) => p.x)) + pad;
  const maxY = Math.max(...all.map((p) => p.y)) + pad;
  const scale = 3;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil((maxX - minX) * scale));
  canvas.height = Math.max(1, Math.ceil((maxY - minY) * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.setTransform(scale, 0, 0, scale, -minX * scale, -minY * scale);
  for (const s of strokes) drawStroke(ctx, s);
  return canvas.toDataURL("image/png");
}
