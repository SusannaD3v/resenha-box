import { useId } from "react";
import { AVATAR_OPTIONS, type AvatarId } from "@/lib/types";

const LEGACY_AVATAR_MAP: Record<string, AvatarId> = {
  cash: "cifrao",
  "eight-ball": "bola-8",
  bunny: "playboy",
  beer: "latao-skol",
  fire: "fogo",
  skull: "caveira-oculos",
  smoke: "maconha",
  cocktail: "martini",
};

const VALID_AVATAR_IDS = new Set<string>(AVATAR_OPTIONS.map((a) => a.id));

export function resolveAvatarId(avatar: string | undefined | null): AvatarId {
  if (!avatar) return "fogo";
  if (VALID_AVATAR_IDS.has(avatar)) return avatar as AvatarId;
  return LEGACY_AVATAR_MAP[avatar] ?? "fogo";
}

export function getAvatarEmoji(avatar: AvatarId | string): string {
  const resolved = resolveAvatarId(avatar);
  return AVATAR_OPTIONS.find((a) => a.id === resolved)?.emoji ?? "🔥";
}

const SIZE_MAP = {
  xs: "h-6 w-6",
  sm: "h-8 w-8",
  md: "h-11 w-11",
  lg: "h-14 w-14",
  xl: "h-20 w-20",
  full: "h-full w-full",
};

function renderAvatarSvg(id: AvatarId, gradientId: string) {
  switch (id) {
    case "cifrao":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full">
          <circle cx="32" cy="32" r="29" fill="#1b3a2b" stroke="#d4af37" strokeWidth="3" />
          <circle cx="32" cy="32" r="23" fill="none" stroke="#f3d98b" strokeWidth="1.5" strokeDasharray="3 3" />
          <text x="32" y="44" textAnchor="middle" fill="#f3d98b" fontSize="34" fontWeight="900" fontFamily="Georgia, serif">$</text>
        </svg>
      );

    case "playboy":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full">
          <circle cx="32" cy="32" r="29" fill="#2a0e18" stroke="#f3d98b" strokeWidth="2.5" />
          {/* Left & Right Bunny Ears */}
          <ellipse cx="26" cy="18" rx="4.5" ry="13" transform="rotate(-14 26 18)" fill="#faf6ee" />
          <ellipse cx="38" cy="18" rx="4.5" ry="13" transform="rotate(14 38 18)" fill="#faf6ee" />
          {/* Bunny Head */}
          <ellipse cx="32" cy="34" rx="11" ry="9.5" fill="#faf6ee" />
          <circle cx="29" cy="33" r="1.8" fill="#1a0b0e" />
          {/* Bowtie */}
          <polygon points="32,46 21,41 21,51" fill="#d4af37" />
          <polygon points="32,46 43,41 43,51" fill="#d4af37" />
          <circle cx="32" cy="46" r="2.6" fill="#f3d98b" />
        </svg>
      );

    case "coroa":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full">
          <circle cx="32" cy="32" r="29" fill="#26130b" stroke="#d4af37" strokeWidth="2.5" />
          <path d="M12 44 L15 22 L25 32 L32 16 L39 32 L49 22 L52 44 Z" fill="#f3d98b" stroke="#b8860b" strokeWidth="2" strokeLinejoin="round" />
          <rect x="13" y="44" width="38" height="6" rx="2" fill="#d4af37" />
          <circle cx="32" cy="15" r="2.8" fill="#ef4444" />
          <circle cx="15" cy="21" r="2.3" fill="#38bdf8" />
          <circle cx="49" cy="21" r="2.3" fill="#38bdf8" />
        </svg>
      );

    case "caveira-oculos":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full">
          <circle cx="32" cy="32" r="29" fill="#18181b" stroke="#e4e4e7" strokeWidth="2.5" />
          {/* Skull */}
          <path d="M17 31 C17 19 23 13 32 13 C41 13 47 19 47 31 C47 37 44 41 41 43 L41 50 L23 50 L23 43 C20 41 17 37 17 31 Z" fill="#f4f4f5" />
          {/* Sunglasses */}
          <rect x="18" y="25" width="12.5" height="8" rx="2.5" fill="#09090b" stroke="#d4af37" strokeWidth="1.5" />
          <rect x="33.5" y="25" width="12.5" height="8" rx="2.5" fill="#09090b" stroke="#d4af37" strokeWidth="1.5" />
          <line x1="30.5" y1="28.5" x2="33.5" y2="28.5" stroke="#d4af37" strokeWidth="2" />
          <line x1="20" y1="27.5" x2="24" y2="27.5" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="1.2" />
          <line x1="35.5" y1="27.5" x2="39.5" y2="27.5" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="1.2" />
          {/* Nose & Teeth */}
          <polygon points="32,35 29.5,39.5 34.5,39.5" fill="#18181b" />
          <line x1="27" y1="44" x2="27" y2="50" stroke="#18181b" strokeWidth="2" />
          <line x1="32" y1="44" x2="32" y2="50" stroke="#18181b" strokeWidth="2" />
          <line x1="37" y1="44" x2="37" y2="50" stroke="#18181b" strokeWidth="2" />
        </svg>
      );

    case "fogo":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full">
          <circle cx="32" cy="32" r="29" fill="#2b0d09" stroke="#f97316" strokeWidth="2.5" />
          <path d="M33 11 C37 21 48 25 46 39 C45 48 39 53 32 53 C23 53 18 46 18 37 C18 30 22 25 25 22 C25 26 27 28 28 28 C27 21 30 15 33 11 Z" fill="#f97316" />
          <path d="M32 26 C35 32 40 35 39 43 C38 48 35 51 32 51 C28 51 25 47 25 42 C25 37 28 34 32 26 Z" fill="#fde047" />
        </svg>
      );

    case "dado":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full">
          <circle cx="32" cy="32" r="29" fill="#2a0e18" stroke="#f3d98b" strokeWidth="2.5" />
          <rect x="16" y="16" width="32" height="32" rx="7" fill="#faf6ee" stroke="#d4af37" strokeWidth="2" />
          <circle cx="24" cy="24" r="3" fill="#991b1b" />
          <circle cx="40" cy="24" r="3" fill="#991b1b" />
          <circle cx="32" cy="32" r="3" fill="#991b1b" />
          <circle cx="24" cy="40" r="3" fill="#991b1b" />
          <circle cx="40" cy="40" r="3" fill="#991b1b" />
        </svg>
      );

    case "raio":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full">
          <circle cx="32" cy="32" r="29" fill="#172554" stroke="#facc15" strokeWidth="2.5" />
          <polygon points="36,10 18,35 31,35 27,54 46,28 33,28" fill="#facc15" stroke="#fef08a" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      );

    case "martini":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full">
          <circle cx="32" cy="32" r="29" fill="#0d2b2b" stroke="#5fd1d1" strokeWidth="2.5" />
          <polygon points="15,17 49,17 32,37" fill="#5fd1d1" fillOpacity="0.28" stroke="#e2f8f8" strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="20,22 44,22 32,35" fill="#5fd1d1" />
          <line x1="32" y1="37" x2="32" y2="50" stroke="#e2f8f8" strokeWidth="2.8" />
          <line x1="22" y1="50" x2="42" y2="50" stroke="#e2f8f8" strokeWidth="3" strokeLinecap="round" />
          <line x1="34" y1="26" x2="45" y2="14" stroke="#d4af37" strokeWidth="2" />
          <circle cx="37" cy="23" r="3.5" fill="#84cc16" />
          <circle cx="37" cy="23" r="1.2" fill="#ef4444" />
        </svg>
      );

    case "royal-salute":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full">
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#0f2557" />
              <stop offset="35%" stopColor="#1e40af" />
              <stop offset="65%" stopColor="#172554" />
              <stop offset="100%" stopColor="#091433" />
            </linearGradient>
          </defs>
          <circle cx="32" cy="32" r="29" fill="#070d1f" stroke="#d4af37" strokeWidth="2.5" />
          {/* Ornate Gold Crown Stopper */}
          <path d="M27 11 L29 8 L32 10 L35 8 L37 11 Z" fill="#f3d98b" />
          <rect x="26.5" y="11" width="11" height="4.5" rx="1.5" fill="#d4af37" stroke="#fef08a" strokeWidth="0.7" />
          {/* Neck & Gold Collar */}
          <rect x="28" y="15.5" width="8" height="4" fill="#172554" />
          <rect x="27" y="18.5" width="10" height="2" rx="1" fill="#d4af37" />
          {/* Tall Structured Royal Porcelain Decanter */}
          <path d="M25 20.5 L39 20.5 L44 26 L44 50 C44 52.5 42 54 39.5 54 L24.5 54 C22 54 20 52.5 20 50 L20 26 Z" fill={`url(#${gradientId})`} stroke="#60a5fa" strokeOpacity="0.45" strokeWidth="1.2" />
          {/* Porcelain Highlight */}
          <line x1="23.5" y1="27" x2="23.5" y2="49" stroke="#ffffff" strokeOpacity="0.32" strokeWidth="2" strokeLinecap="round" />
          {/* Gold Medallion Crest */}
          <path d="M24 29 H40 V41 C40 45 32 48 32 48 C32 48 24 45 24 41 Z" fill="#0b1736" stroke="#f3d98b" strokeWidth="1.6" />
          <text x="32" y="38.5" textAnchor="middle" fill="#f3d98b" fontSize="9.5" fontWeight="900" fontFamily="Georgia, serif">21</text>
          <line x1="27" y1="42" x2="37" y2="42" stroke="#d4af37" strokeWidth="1.2" />
        </svg>
      );

    case "latao-skol":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full">
          <circle cx="32" cy="32" r="29" fill="#1e1b0a" stroke="#facc15" strokeWidth="2.5" />
          {/* Can Body */}
          <rect x="20" y="13" width="24" height="39" rx="4" fill="#facc15" stroke="#eab308" strokeWidth="1.5" />
          {/* Silver Rim */}
          <rect x="21" y="11" width="22" height="4" rx="1.5" fill="#e2e8f0" />
          <rect x="21" y="50" width="22" height="3" rx="1" fill="#cbd5e1" />
          {/* Red Ribbon */}
          <rect x="20" y="25" width="24" height="12" fill="#dc2626" />
          <text x="32" y="34" textAnchor="middle" fill="#ffffff" fontSize="8.5" fontWeight="900" fontFamily="sans-serif">SKOL</text>
        </svg>
      );

    case "sonic":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full">
          <circle cx="32" cy="32" r="29" fill="#0c1e4a" stroke="#38bdf8" strokeWidth="2.5" />
          {/* Blue Spikes */}
          <path d="M13 24 L25 20 L18 13 L33 17 L44 14 L41 24 L51 28 L43 37 L48 45 L35 46 L23 47 L16 37 Z" fill="#2563eb" />
          {/* Tan Muzzle & Eyes */}
          <ellipse cx="33" cy="38" rx="11" ry="7" fill="#fed7aa" />
          <ellipse cx="28" cy="29" rx="4" ry="6" fill="#ffffff" />
          <ellipse cx="37" cy="29" rx="4" ry="6" fill="#ffffff" />
          <circle cx="29" cy="30" r="2" fill="#16a34a" />
          <circle cx="36" cy="30" r="2" fill="#16a34a" />
          <ellipse cx="33" cy="35" rx="2.5" ry="1.8" fill="#09090b" />
        </svg>
      );

    case "dinossauro":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full">
          <circle cx="32" cy="32" r="29" fill="#1f2937" stroke="#9ca3af" strokeWidth="2.5" />
          {/* Pixel-style Chrome T-Rex */}
          <path d="M30 14 H48 V26 H38 V29 H44 V32 H34 V38 H39 V41 H34 V49 H30 V43 H25 V49 H21 V38 H16 V32 H20 V35 H24 V26 H30 Z" fill="#e5e7eb" />
          <rect x="34" y="17" width="3" height="3" fill="#111827" />
        </svg>
      );

    case "pica-pau":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full">
          <circle cx="32" cy="32" r="29" fill="#0b1d36" stroke="#ef4444" strokeWidth="2.5" />
          {/* Blue Shoulders / Body */}
          <path d="M13 55 C15 45 22 42 32 42 C42 42 49 45 51 55 Z" fill="#1d4ed8" />
          {/* White Feather Collar */}
          <path d="M21 44 L25 49 L32 45 L39 49 L43 44 C39 41 25 41 21 44 Z" fill="#ffffff" stroke="#cbd5e1" strokeWidth="0.8" />
          {/* Iconic RED Head + Swept Spiky Red Crest (Topete) */}
          <path
            d="M15 24 C10 18 14 10 23 12 C21 8 28 7 35 11 C40 13 44 17 45 23 C46 31 43 39 38 43 C34 45 26 45 22 42 C17 38 17 31 19 27 C16 27 13 26 15 24 Z"
            fill="#dc2626"
            stroke="#7f1d1d"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* White Cheeks / Chin */}
          <path d="M20 35 C22 41 28 44 35 43 C39 42 41 39 41 36 C36 39 26 39 20 35 Z" fill="#ffffff" />
          {/* Two HUGE Tall Side-by-Side Oval Eyes */}
          <ellipse cx="28" cy="24.5" rx="4.6" ry="7.2" fill="#ffffff" stroke="#18181b" strokeWidth="1.3" />
          <ellipse cx="36.5" cy="24.5" rx="4.6" ry="7.2" fill="#ffffff" stroke="#18181b" strokeWidth="1.3" />
          {/* Bright Green Irises + Pupils */}
          <ellipse cx="29.2" cy="25.5" rx="2.3" ry="3.5" fill="#16a34a" />
          <ellipse cx="37.7" cy="25.5" rx="2.3" ry="3.5" fill="#16a34a" />
          <circle cx="29.5" cy="25.5" r="1.3" fill="#09090b" />
          <circle cx="38" cy="25.5" r="1.3" fill="#09090b" />
          <circle cx="28.6" cy="23.8" r="0.9" fill="#ffffff" />
          <circle cx="37.1" cy="23.8" r="0.9" fill="#ffffff" />
          {/* Expressive Mischievous Yellow Beak (Open Laugh) */}
          <path d="M33 29.5 C41 28.5 51 29.5 56 32 C50 35 41 35.5 33 34.5 Z" fill="#facc15" stroke="#92400e" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M34 34.5 C41 35 48 34.5 51 35.5 C46 39.5 38 40.5 33 38.5 Z" fill="#eab308" stroke="#92400e" strokeWidth="1.2" strokeLinejoin="round" />
          {/* Open Mouth Interior & Tongue */}
          <path d="M35 34.5 C40 34.8 45 34.6 48 35.4 C45 37.8 39 38.2 35 37 Z" fill="#7f1d1d" />
          <ellipse cx="40" cy="36.8" rx="3.2" ry="1.3" fill="#f87171" />
        </svg>
      );

    case "hello-kitty":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full">
          <circle cx="32" cy="32" r="29" fill="#0d0712" stroke="#c026d3" strokeWidth="2.5" />
          {/* Classic Recognizable White Hello Kitty Head + Ears with Bold Black Outline */}
          <path
            d="M15 28 L13 15 C13 13 15 12 17 13 L25 18.5 C27.2 18 29.5 17.8 32 17.8 C34.5 17.8 36.8 18 39 18.5 L47 13 C49 12 51 13 51 15 L49 28 C51 31 51.5 35 50 39 C47.5 45.5 40.5 48.5 32 48.5 C23.5 48.5 16.5 45.5 14 39 C12.5 35 13 31 15 28 Z"
            fill="#ffffff"
            stroke="#18181b"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Iconic Black & Crimson Gothic Bow on Right Ear */}
          <ellipse cx="40.5" cy="18.5" rx="4.5" ry="3.8" transform="rotate(-18 40.5 18.5)" fill="#18181b" stroke="#e11d48" strokeWidth="1.4" />
          <ellipse cx="48.5" cy="22" rx="4.5" ry="3.8" transform="rotate(24 48.5 22)" fill="#18181b" stroke="#e11d48" strokeWidth="1.4" />
          <circle cx="44.5" cy="20.2" r="2.6" fill="#e11d48" stroke="#18181b" strokeWidth="1" />
          {/* Classic Wide-Set Oval Eyes */}
          <ellipse cx="22.5" cy="34.5" rx="2.1" ry="2.9" fill="#18181b" />
          <ellipse cx="41.5" cy="34.5" rx="2.1" ry="2.9" fill="#18181b" />
          {/* Classic Oval Nose (dark gold/crimson) */}
          <ellipse cx="32" cy="38.2" rx="2.9" ry="1.9" fill="#e11d48" stroke="#18181b" strokeWidth="1.1" />
          {/* Iconic 3 Whiskers on Each Side */}
          <line x1="8.5" y1="30.5" x2="16.5" y2="32" stroke="#18181b" strokeWidth="2" strokeLinecap="round" />
          <line x1="7.5" y1="35.5" x2="16" y2="35.5" stroke="#18181b" strokeWidth="2" strokeLinecap="round" />
          <line x1="9" y1="40.5" x2="17" y2="39" stroke="#18181b" strokeWidth="2" strokeLinecap="round" />
          <line x1="55.5" y1="30.5" x2="47.5" y2="32" stroke="#18181b" strokeWidth="2" strokeLinecap="round" />
          <line x1="56.5" y1="35.5" x2="48" y2="35.5" stroke="#18181b" strokeWidth="2" strokeLinecap="round" />
          <line x1="55" y1="40.5" x2="47" y2="39" stroke="#18181b" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case "uno-mais-4":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full">
          <circle cx="32" cy="32" r="29" fill="#111115" stroke="#facc15" strokeWidth="2.5" />
          {/* Black Uno Card with White Border */}
          <rect x="16" y="10" width="32" height="44" rx="5" fill="#09090b" stroke="#ffffff" strokeWidth="2.2" />
          {/* Tilted White Oval */}
          <ellipse cx="32" cy="32" rx="13" ry="18" transform="rotate(24 32 32)" fill="none" stroke="#ffffff" strokeWidth="1.6" />
          {/* 4 Colored Wild Mini-Cards */}
          <rect x="21" y="26" width="9" height="12" rx="2" fill="#ef4444" stroke="#ffffff" strokeWidth="1" />
          <rect x="26" y="21" width="9" height="12" rx="2" fill="#2563eb" stroke="#ffffff" strokeWidth="1" />
          <rect x="30" y="28" width="9" height="12" rx="2" fill="#22c55e" stroke="#ffffff" strokeWidth="1" />
          <rect x="35" y="23" width="9" height="12" rx="2" fill="#facc15" stroke="#ffffff" strokeWidth="1" />
          {/* Corner +4 Indices */}
          <text x="19" y="19" fill="#ffffff" fontSize="8" fontWeight="900" fontFamily="sans-serif">+4</text>
          <text x="45" y="51" textAnchor="end" fill="#ffffff" fontSize="8" fontWeight="900" fontFamily="sans-serif">+4</text>
        </svg>
      );

    case "isqueiro-bic":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full">
          <circle cx="32" cy="32" r="29" fill="#141118" stroke="#fb923c" strokeWidth="2.5" />
          {/* Flame */}
          <path d="M31 6 C35 12 37 16 35 21 C34 23 28 23 27 20 C26 16 29 11 31 6 Z" fill="#f97316" />
          <path d="M31 12 C33 15 34 18 33 20.5 C32 22 30 22 29.5 20 C29 18 30 15 31 12 Z" fill="#fef08a" />
          {/* Metallic Silver Wind Guard */}
          <path d="M23 21 H36 V30 H23 Z" fill="#cbd5e1" stroke="#64748b" strokeWidth="1" />
          <line x1="26" y1="21" x2="26" y2="29" stroke="#ffffff" strokeOpacity="0.6" strokeWidth="1.4" />
          {/* Spark Wheel & Red Gas Trigger */}
          <circle cx="38.5" cy="24" r="3" fill="#94a3b8" stroke="#475569" strokeWidth="1" />
          <rect x="36" y="26.5" width="6.5" height="3.5" rx="1" fill="#dc2626" />
          {/* Iconic Red Bic Body */}
          <rect x="22" y="30" width="20" height="26" rx="4" fill="#dc2626" stroke="#991b1b" strokeWidth="1.2" />
          <line x1="25.5" y1="33" x2="25.5" y2="53" stroke="#ffffff" strokeOpacity="0.3" strokeWidth="2" strokeLinecap="round" />
          <text x="32" y="46" textAnchor="middle" fill="#ffffff" fontSize="8" fontWeight="900" fontFamily="sans-serif" letterSpacing="0.8">BIC</text>
        </svg>
      );

    case "alien":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full">
          <circle cx="32" cy="32" r="29" fill="#052e16" stroke="#4ade80" strokeWidth="2.5" />
          <path d="M32 12 C46 12 49 24 46 35 C43 44 37 52 32 52 C27 52 21 44 18 35 C15 24 18 12 32 12 Z" fill="#4ade80" />
          <ellipse cx="25" cy="31" rx="5.5" ry="8" transform="rotate(-24 25 31)" fill="#09090b" />
          <ellipse cx="39" cy="31" rx="5.5" ry="8" transform="rotate(24 39 31)" fill="#09090b" />
          <circle cx="24" cy="28" r="1.4" fill="#ffffff" fillOpacity="0.7" />
          <circle cx="38" cy="28" r="1.4" fill="#ffffff" fillOpacity="0.7" />
          <path d="M28 43 Q32 45 36 43" stroke="#052e16" strokeWidth="2" fill="none" strokeLinecap="round" />
        </svg>
      );

    case "bateria-1":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full">
          <circle cx="32" cy="32" r="29" fill="#2b090c" stroke="#ef4444" strokeWidth="2.5" />
          <rect x="13" y="21" width="35" height="22" rx="4" fill="#18181b" stroke="#f87171" strokeWidth="2.5" />
          <rect x="48" y="27" width="4" height="10" rx="1.5" fill="#f87171" />
          <rect x="16.5" y="24.5" width="5" height="15" rx="1.5" fill="#ef4444" />
          <text x="34" y="36" textAnchor="middle" fill="#fecaca" fontSize="12" fontWeight="900" fontFamily="monospace">1%</text>
        </svg>
      );

    case "cone":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full">
          <circle cx="32" cy="32" r="29" fill="#261408" stroke="#fb923c" strokeWidth="2.5" />
          <polygon points="32,12 46,48 18,48" fill="#f97316" stroke="#fed7aa" strokeWidth="1.5" strokeLinejoin="round" />
          <polygon points="26,27 38,27 40,33 24,33" fill="#ffffff" />
          <polygon points="22,38 42,38 44,43 20,43" fill="#ffffff" />
          <rect x="13" y="47" width="38" height="5" rx="2" fill="#ea580c" />
        </svg>
      );

    case "bola-8":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full">
          <circle cx="32" cy="32" r="29" fill="#09090b" stroke="#d4af37" strokeWidth="2.5" />
          <circle cx="24" cy="22" r="10" fill="#ffffff" fillOpacity="0.08" />
          <circle cx="32" cy="32" r="13" fill="#faf6ee" />
          <text x="32" y="38.5" textAnchor="middle" fill="#09090b" fontSize="19" fontWeight="900" fontFamily="sans-serif">8</text>
        </svg>
      );

    case "maconha":
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full">
          <circle cx="32" cy="32" r="29" fill="#052e16" stroke="#22c55e" strokeWidth="2.5" />
          <g fill="#22c55e" stroke="#86efac" strokeWidth="0.8">
            <path d="M32 10 C35 20 35 30 32 42 C29 30 29 20 32 10 Z" />
            <path d="M32 42 C24 32 19 25 16 17 C24 22 29 30 32 42 Z" />
            <path d="M32 42 C40 32 45 25 48 17 C40 22 35 30 32 42 Z" />
            <path d="M32 42 C22 39 15 37 11 32 C19 32 26 36 32 42 Z" />
            <path d="M32 42 C42 39 49 37 53 32 C45 32 38 36 32 42 Z" />
            <path d="M32 42 C25 45 20 47 17 46 C22 42 27 41 32 42 Z" />
            <path d="M32 42 C39 45 44 47 47 46 C42 42 37 41 32 42 Z" />
          </g>
          <line x1="32" y1="42" x2="32" y2="53" stroke="#4ade80" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
  }
}

export function AvatarBadge({
  avatar,
  size = "md",
  className = "",
}: {
  avatar: AvatarId | string;
  size?: "xs" | "sm" | "md" | "lg" | "xl" | "full";
  className?: string;
}) {
  const resolved = resolveAvatarId(avatar);
  const gradientId = useId();
  const meta = AVATAR_OPTIONS.find((a) => a.id === resolved);

  return (
    <span
      title={meta?.label ?? "Avatar"}
      className={`inline-flex shrink-0 items-center justify-center rounded-full overflow-hidden shadow select-none ${SIZE_MAP[size]} ${className}`}
      aria-hidden="true"
    >
      {renderAvatarSvg(resolved, gradientId)}
    </span>
  );
}
