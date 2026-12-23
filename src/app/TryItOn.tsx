"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { safeImageSrc } from "@/lib/safe-image-src";
import { readyStencil } from "@/lib/stencil";
import { loadImage, stencilCanvas } from "./stencil-canvas";

interface Art {
  label: string;
  src: string;
}

type Point = { x: number; y: number };

const MAX_SIDE = 1400;

/** Their own design is painted, so a picked file never becomes an element's address. */
function OwnThumb({ src }: { src: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    loadImage(src)
      .then((img) => {
        const side = Math.min(img.naturalWidth, img.naturalHeight);
        const x = (img.naturalWidth - side) / 2;
        const y = (img.naturalHeight - side) / 2;
        ref.current?.getContext("2d")?.drawImage(img, x, y, side, side, 0, 0, 128, 128);
      })
      .catch(() => undefined); // the tracing step already tells them it couldn't be read
  }, [src]);
  return <canvas ref={ref} width={128} height={128} aria-hidden className="h-full w-full" />;
}

/**
 * Place a stencil on a photo of your own skin. Everything happens on the
 * device; the photo only leaves it if the client attaches the result.
 */
export function TryItOn({
  art,
  onClose,
  onUse,
  useLabel = "Add to my request",
}: {
  art: Art[];
  onClose: () => void;
  onUse: (file: File) => void;
  useLabel?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const baseRef = useRef<HTMLImageElement | null>(null);
  const artRef = useRef<CanvasImageSource & { width: number; height: number } | null>(null);
  const strokes = useRef<Point[][]>([]);
  const pointers = useRef(new Map<number, Point>());
  const urls = useRef<string[]>([]);

  const [hasPhoto, setHasPhoto] = useState(false);
  const [own, setOwn] = useState<Art[]>([]);
  const [chosen, setChosen] = useState(art[0]?.src ?? null);
  const [mode, setMode] = useState<"place" | "draw">("place");
  const [error, setError] = useState<string | null>(null);
  const [place, setPlace] = useState({ x: 0.5, y: 0.5, scale: 0.6, turn: 0 });
  const [strokeCount, setStrokeCount] = useState(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    const made = urls.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
      made.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const base = baseRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !base || !ctx) return;
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(base, 0, 0, canvas.width, canvas.height);
    // Multiply, so skin tone and shading show through like a real transfer.
    ctx.globalCompositeOperation = "multiply";
    const piece = artRef.current;
    if (piece) {
      const w = canvas.width * place.scale;
      const h = (w * piece.height) / piece.width;
      ctx.save();
      ctx.translate(place.x * canvas.width, place.y * canvas.height);
      ctx.rotate((place.turn * Math.PI) / 180);
      ctx.drawImage(piece, -w / 2, -h / 2, w, h);
      ctx.restore();
    }
    ctx.strokeStyle = "rgb(20, 20, 20)";
    ctx.lineWidth = Math.max(2, canvas.width / 160);
    ctx.lineCap = ctx.lineJoin = "round";
    for (const stroke of strokes.current) {
      ctx.beginPath();
      stroke.forEach((p, i) => ctx[i ? "lineTo" : "moveTo"](p.x * canvas.width, p.y * canvas.height));
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
  }, [place]);

  useEffect(draw, [draw, hasPhoto, strokeCount]);

  useEffect(() => {
    let stale = false;
    artRef.current = null;
    if (!chosen) return;
    const ready = readyStencil(chosen);
    (ready ? loadImage(ready) : stencilCanvas(chosen))
      .then((piece) => {
        if (stale) return;
        artRef.current = piece;
        draw();
      })
      .catch(() => !stale && setError("Couldn't trace that design. Try another photo of it."));
    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- redraw on placement is handled above
  }, [chosen]);

  async function openPhoto(file: File | undefined) {
    if (!file) return;
    setError(null);
    const url = URL.createObjectURL(file);
    urls.current.push(url);
    try {
      const img = await loadImage(url);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      baseRef.current = img;
      strokes.current = [];
      setStrokeCount(0);
      setHasPhoto(true);
      draw();
    } catch {
      setError("Couldn't open that photo. Try a JPEG or PNG.");
    }
  }

  function addArt(file: File | undefined) {
    if (!file) return;
    setError(null);
    const url = URL.createObjectURL(file);
    urls.current.push(url);
    setOwn((prev) => [...prev, { label: "Your design", src: url }]);
    setChosen(url);
  }

  const at = (e: React.PointerEvent): Point => {
    const box = e.currentTarget.getBoundingClientRect();
    return { x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height };
  };

  function onPointerDown(e: React.PointerEvent) {
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = at(e);
    pointers.current.set(e.pointerId, p);
    if (mode === "draw" && pointers.current.size === 1) {
      strokes.current.push([p]);
      setStrokeCount((n) => n + 1);
    }
  }

  function onPointerMove(e: React.PointerEvent) {
    const before = pointers.current.get(e.pointerId);
    if (!before) return;
    const now = at(e);
    if (mode === "draw") {
      strokes.current[strokes.current.length - 1]?.push(now);
      pointers.current.set(e.pointerId, now);
      draw();
      return;
    }
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
    pointers.current.set(e.pointerId, now);
    const box = e.currentTarget.getBoundingClientRect();
    setPlace((prev) => {
      if (!other) {
        return { ...prev, x: prev.x + now.x - before.x, y: prev.y + now.y - before.y };
      }
      // Two fingers: pinch to resize, twist to turn.
      const vec = (p: Point) => ({ x: (p.x - other.x) * box.width, y: (p.y - other.y) * box.height });
      const a = vec(before);
      const b = vec(now);
      const grow = Math.hypot(b.x, b.y) / Math.max(1, Math.hypot(a.x, a.y));
      const twist = ((Math.atan2(b.y, b.x) - Math.atan2(a.y, a.x)) * 180) / Math.PI;
      const turn = prev.turn + twist;
      return {
        ...prev,
        scale: Math.min(2, Math.max(0.08, prev.scale * grow)),
        turn: ((((turn + 180) % 360) + 360) % 360) - 180,
      };
    });
  }

  function onPointerEnd(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId);
  }

  function finish() {
    canvasRef.current?.toBlob(
      (blob) => {
        if (!blob) return setError("Couldn't save the preview. Try a screenshot instead.");
        onUse(new File([blob], "try-it-on.jpg", { type: "image/jpeg" }));
      },
      "image/jpeg",
      0.88
    );
  }

  const tool = (on: boolean) =>
    `min-h-11 rounded-md px-4 text-sm font-semibold ${on ? "bg-stencil text-white" : "bg-sheet text-ink border border-ink/25"}`;

  return (
    <dialog
      ref={dialogRef}
      aria-label="Try it on"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // Keep Escape and Tab from also reaching the sheet underneath.
      onKeyDown={(e) => e.nativeEvent.stopPropagation()}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-paper p-0 text-ink backdrop:bg-ink/60 sm:m-auto sm:h-[min(92dvh,900px)] sm:w-[min(94vw,980px)] sm:rounded-md"
    >
      <div className="flex h-full flex-col">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-2">
          <div>
            <h2 className="font-display text-4xl font-semibold leading-[0.92]">Try it on</h2>
            <p className="mt-0.5 text-sm text-graphite">Your photo stays on this device unless you add it to a request.</p>
          </div>
          <button type="button" onClick={onClose} className="btn btn-quiet shrink-0">
            Close
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
          <div className="flex min-h-0 flex-1 items-center justify-center bg-ink/5 p-3">
            <canvas
              ref={canvasRef}
              role="img"
              aria-label="Your photo with the stencil placed on it"
              hidden={!hasPhoto}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerEnd}
              onPointerCancel={onPointerEnd}
              className={`max-h-full max-w-full touch-none ${mode === "draw" ? "cursor-crosshair" : "cursor-move"}`}
            />
            {!hasPhoto && (
              <label className="flex max-w-xs cursor-pointer flex-col items-center gap-3 text-center">
                <span className="btn btn-primary">Add a photo of the spot</span>
                <span className="text-sm text-graphite">
                  Shoot it straight on, in daylight, with the whole area in frame.
                </span>
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => openPhoto(e.target.files?.[0])} />
              </label>
            )}
          </div>

          <div className="flex shrink-0 flex-col gap-3 overflow-y-auto border-t border-line p-4 sm:w-72 sm:border-l sm:border-t-0">
            <div className="flex gap-2 overflow-x-auto">
              {[...art, ...own].map((a, i) => (
                <button
                  key={a.src}
                  type="button"
                  aria-pressed={chosen === a.src}
                  aria-label={a.label}
                  onClick={() => {
                    setChosen(a.src);
                    setMode("place");
                  }}
                  className={`h-16 w-16 shrink-0 overflow-hidden rounded-md border-2 bg-sheet ${chosen === a.src ? "border-stencil" : "border-line"}`}
                >
                  {i < art.length ? (
                    // eslint-disable-next-line @next/next/no-img-element -- small, already sized stencil
                    <img src={safeImageSrc(readyStencil(art[i].src) ?? art[i].src)} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <OwnThumb src={a.src} />
                  )}
                </button>
              ))}
              <label className="flex h-16 w-20 shrink-0 cursor-pointer items-center justify-center rounded-md border border-dashed border-ink/35 bg-sheet px-1 text-center text-xs font-semibold text-stencil">
                Your own design
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => addArt(e.target.files?.[0])} />
              </label>
            </div>

            {hasPhoto && (
              <>
                <div className="flex gap-2">
                  <button type="button" aria-pressed={mode === "place"} onClick={() => setMode("place")} className={tool(mode === "place")}>
                    Place
                  </button>
                  <button type="button" aria-pressed={mode === "draw"} onClick={() => setMode("draw")} className={tool(mode === "draw")}>
                    Draw
                  </button>
                  {strokeCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        strokes.current.pop();
                        setStrokeCount(strokes.current.length);
                      }}
                      className={tool(false)}
                    >
                      Undo
                    </button>
                  )}
                </div>
                {mode === "place" ? (
                  <div className="grid grid-cols-2 gap-x-4 sm:grid-cols-1">
                    <label className="text-sm font-semibold">
                      Size
                      <input
                        type="range"
                        min={8}
                        max={200}
                        value={Math.round(place.scale * 100)}
                        onChange={(e) => setPlace((p) => ({ ...p, scale: Number(e.target.value) / 100 }))}
                        className="h-9"
                      />
                    </label>
                    <label className="text-sm font-semibold">
                      Turn
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        value={Math.round(place.turn)}
                        onChange={(e) => setPlace((p) => ({ ...p, turn: Number(e.target.value) }))}
                        className="h-9"
                      />
                    </label>
                  </div>
                ) : (
                  <p className="text-sm text-graphite">Sketch the shape or flow you have in mind. Rough is fine.</p>
                )}
                <label className="inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-stencil">
                  Use a different photo
                  <input type="file" accept="image/*" className="sr-only" onChange={(e) => openPhoto(e.target.files?.[0])} />
                </label>
                <button type="button" onClick={finish} className="btn btn-primary">
                  {useLabel}
                </button>
              </>
            )}
            {error && (
              <p role="alert" className="text-sm text-alarm">
                {error}
              </p>
            )}
          </div>
        </div>
      </div>
    </dialog>
  );
}
