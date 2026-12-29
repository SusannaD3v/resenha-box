"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw, Send } from "lucide-react";

const CHAOTIC_PALETTE = [
  { hex: "#ffb703", label: "Ouro" },
  { hex: "#ff4d6d", label: "Coral" },
  { hex: "#00e5c3", label: "Menta" },
  { hex: "#fff6e5", label: "Creme" },
  { hex: "#38bdf8", label: "Azul" },
];

interface DrawingCanvasProps {
  mode: "drawful" | "pictionary";
  onSubmit?: (dataUrl: string) => void;
  onLiveChange?: (dataUrl: string) => void;
  submitLabel?: string;
  disabled?: boolean;
}

export function DrawingCanvas({
  mode,
  onSubmit,
  onLiveChange,
  submitLabel = "Enviar desenho",
  disabled = false,
}: DrawingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const [color, setColor] = useState(CHAOTIC_PALETTE[0].hex);
  const [hasStrokes, setHasStrokes] = useState(false);

  const resetBackground = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#0c0f24";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, []);

  useEffect(() => {
    resetBackground();
  }, [resetBackground]);

  const getPoint = (
    e: React.PointerEvent<HTMLCanvasElement>
  ): { x: number; y: number } => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { x, y } = getPoint(e);
    isDrawingRef.current = true;
    ctx.strokeStyle = color;
    ctx.lineWidth = mode === "drawful" ? 6 : 5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.1, y + 0.1);
    ctx.stroke();
    setHasStrokes(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || disabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { x, y } = getPoint(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    const canvas = canvasRef.current;
    if (canvas && onLiveChange) {
      onLiveChange(canvas.toDataURL("image/png"));
    }
  };

  const handleClear = () => {
    resetBackground();
    setHasStrokes(false);
    const canvas = canvasRef.current;
    if (canvas && onLiveChange) {
      onLiveChange(canvas.toDataURL("image/png"));
    }
  };

  const handleSubmit = () => {
    const canvas = canvasRef.current;
    if (!canvas || !onSubmit) return;
    onSubmit(canvas.toDataURL("image/png"));
  };

  const isDrawful = mode === "drawful";
  const canvasWidth = isDrawful ? 560 : 480;
  const canvasHeight = isDrawful ? 448 : 360;

  return (
    <div className="flex flex-col gap-2.5">
      <div
        className={`relative mx-auto w-full overflow-hidden rounded-2xl border-[3px] border-[#090b1a] bg-[#0c0f24] shadow-[4px_4px_0_#090b1a] ${
          isDrawful
            ? "max-w-[calc(42dvh*1.25)]"
            : "max-w-[calc(38dvh*1.333)]"
        }`}
      >
        <canvas
          ref={canvasRef}
          width={canvasWidth}
          height={canvasHeight}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`w-full touch-none cursor-crosshair block ${
            isDrawful ? "aspect-[5/4]" : "aspect-[4/3]"
          }`}
        />
        {mode === "drawful" && (
          <span className="pointer-events-none absolute top-2 right-2 rounded-lg border-2 border-[#090b1a] bg-[#171b3a]/90 px-2 py-0.5 text-[10px] font-bold text-[#fff6e5]/80 shadow-[2px_2px_0_#090b1a]">
            Sem borracha
          </span>
        )}
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {CHAOTIC_PALETTE.map((swatch) => {
            const active = color === swatch.hex;
            return (
              <button
                key={swatch.hex}
                type="button"
                onClick={() => setColor(swatch.hex)}
                aria-label={`Cor ${swatch.label}`}
                aria-pressed={active}
                className={`box-btn-subtle h-8 w-8 rounded-full border-2 border-[#090b1a] ${
                  active
                    ? "scale-110 ring-2 ring-[#ffb703] ring-offset-2 ring-offset-[#171b3a]"
                    : "opacity-80 hover:opacity-100"
                }`}
                style={{ backgroundColor: swatch.hex }}
              />
            );
          })}
        </div>

        {mode === "pictionary" && (
          <button
            type="button"
            onClick={handleClear}
            className="box-btn inline-flex items-center gap-1.5 rounded-xl border-2 border-[#090b1a] bg-[#212650] px-3 py-1.5 text-xs font-bold text-[#fff6e5] shadow-[3px_3px_0_#090b1a]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Limpar
          </button>
        )}
      </div>

      {onSubmit && (
        <button
          type="button"
          disabled={disabled || !hasStrokes}
          onClick={handleSubmit}
          className="box-btn box-hover-lift flex w-full min-h-12 items-center justify-center gap-2 rounded-2xl border-[3px] border-[#090b1a] bg-[#ffb703] px-5 py-2.5 font-display text-base font-extrabold text-[#0e1026] shadow-[5px_5px_0_#ff4d6d] disabled:opacity-40"
        >
          <Send className="h-4 w-4 stroke-[2.6]" />
          {submitLabel}
        </button>
      )}
    </div>
  );
}
