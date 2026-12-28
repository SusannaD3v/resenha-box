"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, ChevronDown } from "lucide-react";

export interface SelectOption<T extends string | number = string> {
  value: T;
  label: string;
}

interface AppSelectProps<T extends string | number = string> {
  value: T;
  onChange: (value: T) => void;
  options: SelectOption<T>[];
  compact?: boolean;
  direction?: "down" | "up";
  ariaLabel?: string;
}

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

export function AppSelect<T extends string | number = string>({
  value,
  onChange,
  options,
  compact = false,
  direction = "down",
  ariaLabel,
}: AppSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const selected = options.find((o) => o.value === value) ?? options[0];

  return (
    <div ref={rootRef} className="relative w-full">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`box-btn-subtle flex w-full items-center justify-between gap-2 bg-[#0e1026] border-2 text-left font-bold text-[#fff6e5] outline-none ${
          compact
            ? "min-h-10 rounded-xl px-3 py-2 text-xs"
            : "min-h-12 rounded-xl px-3.5 py-2.5 text-sm shadow-[3px_3px_0_#090b1a]"
        } ${
          open
            ? "border-[#ffb703] ring-2 ring-[#ffb703]/25"
            : "border-[#090b1a] ring-1 ring-[#fff6e5]/12 hover:border-[#fff6e5]/30"
        }`}
      >
        <span className="truncate">{selected?.label}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#ffb703] transition-transform duration-150 ease-[var(--ease-out)] ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            role="listbox"
            initial={
              reduceMotion
                ? { opacity: 0 }
                : { opacity: 0, y: direction === "up" ? 4 : -4, scale: 0.96 }
            }
            animate={
              reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }
            }
            exit={
              reduceMotion
                ? { opacity: 0 }
                : { opacity: 0, y: direction === "up" ? 4 : -4, scale: 0.96 }
            }
            transition={{ duration: 0.16, ease: EASE_OUT }}
            style={{
              transformOrigin: direction === "up" ? "bottom center" : "top center",
            }}
            className={`absolute left-0 right-0 z-50 max-h-60 overflow-y-auto rounded-2xl border-2 border-[#090b1a] bg-[#171b3a] p-1.5 shadow-[0_12px_28px_rgba(0,0,0,0.65),4px_4px_0_#090b1a] ring-1 ring-[#fff6e5]/14 ${
              direction === "up"
                ? "bottom-[calc(100%+6px)]"
                : "top-[calc(100%+6px)]"
            }`}
          >
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <li
                  key={String(opt.value)}
                  role="option"
                  aria-selected={isSelected}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left font-bold transition-[background-color,color] duration-120 ease-[var(--ease-out)] ${
                      compact ? "text-xs" : "text-sm"
                    } ${
                      isSelected
                        ? "bg-[#ffb703] text-[#0e1026]"
                        : "text-[#fff6e5]/85 hover:bg-[#212650] hover:text-[#fff6e5]"
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && (
                      <Check className="h-4 w-4 shrink-0 text-[#0e1026] stroke-[2.8]" />
                    )}
                  </button>
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
