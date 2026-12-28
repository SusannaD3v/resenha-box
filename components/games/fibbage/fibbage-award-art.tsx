"use client";

import { motion } from "framer-motion";

export type AwardArtKind =
  | "maior-mentiroso"
  | "trouxa-da-mesa"
  | "detector-de-mentiras"
  | "conto-do-pescador"
  | "rei-do-shot";

export function FibbageAwardArt({
  kind,
  large = false,
}: {
  kind: AwardArtKind;
  large?: boolean;
}) {
  const sizeClass = large ? "h-36 w-36 lg:h-44 lg:w-44" : "h-24 w-24";

  switch (kind) {
    case "conto-do-pescador":
      // Sly villain fish on a golden hook (Prêmio Conto do Pescador)
      return (
        <motion.svg
          viewBox="0 0 140 140"
          className={`${sizeClass} drop-shadow-[0_8px_20px_rgba(255,77,109,0.4)]`}
          initial={{ rotate: -10, scale: 0.7 }}
          animate={{ rotate: [0, -5, 4, 0], scale: 1 }}
          transition={{ duration: 1.4, ease: "easeInOut" }}
          aria-hidden="true"
        >
          {/* Glow halo */}
          <circle cx="70" cy="74" r="56" fill="#ff4d6d" fillOpacity="0.16" />
          {/* Fishing line & hook */}
          <path
            d="M70 4 V30 C70 40 82 40 82 32"
            fill="none"
            stroke="#fff6e5"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle cx="70" cy="14" r="5" fill="#ffb703" stroke="#10132a" strokeWidth="3" />
          {/* Tail fin */}
          <path
            d="M28 76 L8 54 L14 76 L8 98 Z"
            fill="#ff4d6d"
            stroke="#10132a"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          {/* Top dorsal fin */}
          <path
            d="M52 46 Q68 24 88 46 Z"
            fill="#ffb703"
            stroke="#10132a"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          {/* Fish body */}
          <ellipse
            cx="72"
            cy="76"
            rx="44"
            ry="30"
            fill="#ff4d6d"
            stroke="#10132a"
            strokeWidth="4.5"
          />
          {/* Belly highlight */}
          <path
            d="M42 86 Q72 104 104 86"
            fill="none"
            stroke="#fff6e5"
            strokeWidth="4"
            strokeLinecap="round"
            opacity="0.55"
          />
          {/* Scales */}
          <path
            d="M52 68 Q58 74 52 80 M64 66 Q70 72 64 78"
            fill="none"
            stroke="#10132a"
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.4"
          />
          {/* Long Pinocchio liar nose */}
          <path
            d="M112 72 L134 68 L134 78 L112 80 Z"
            fill="#ffb703"
            stroke="#10132a"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          {/* Sly villain eye + angry brow */}
          <circle cx="94" cy="68" r="9" fill="#fff6e5" stroke="#10132a" strokeWidth="3.5" />
          <circle cx="96" cy="69" r="4" fill="#10132a" />
          <path
            d="M82 57 L104 63"
            stroke="#10132a"
            strokeWidth="5"
            strokeLinecap="round"
          />
          {/* Cheeky wicked grin */}
          <path
            d="M84 85 Q98 94 110 83"
            fill="none"
            stroke="#10132a"
            strokeWidth="4"
            strokeLinecap="round"
          />
          {/* Trophy base */}
          <rect
            x="44"
            y="112"
            width="52"
            height="14"
            rx="5"
            fill="#ffb703"
            stroke="#10132a"
            strokeWidth="4"
          />
        </motion.svg>
      );

    case "trouxa-da-mesa":
      // Jester / Clown Hat Trophy with bells & dizzy stars (Trouxa da Mesa)
      return (
        <motion.svg
          viewBox="0 0 140 140"
          className={`${sizeClass} drop-shadow-[0_8px_20px_rgba(255,183,3,0.4)]`}
          initial={{ y: -18, scale: 0.7 }}
          animate={{ y: 0, rotate: [0, -6, 6, 0], scale: 1 }}
          transition={{ duration: 1.2, ease: "easeOut" }}
          aria-hidden="true"
        >
          <circle cx="70" cy="72" r="56" fill="#ffb703" fillOpacity="0.16" />
          {/* Left jester horn */}
          <path
            d="M54 68 Q26 30 16 56 Q34 62 42 82 Z"
            fill="#ff4d6d"
            stroke="#10132a"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          {/* Right jester horn */}
          <path
            d="M86 68 Q114 30 124 56 Q106 62 98 82 Z"
            fill="#00e5c3"
            stroke="#10132a"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          {/* Center jester horn */}
          <path
            d="M52 74 Q70 16 88 74 Z"
            fill="#ffb703"
            stroke="#10132a"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          {/* Jester bells */}
          <circle cx="15" cy="57" r="8" fill="#ffb703" stroke="#10132a" strokeWidth="3.5" />
          <circle cx="125" cy="57" r="8" fill="#ffb703" stroke="#10132a" strokeWidth="3.5" />
          <circle cx="70" cy="24" r="9" fill="#fff6e5" stroke="#10132a" strokeWidth="3.5" />
          {/* Clown face / collar band */}
          <rect
            x="36"
            y="72"
            width="68"
            height="46"
            rx="22"
            fill="#fff6e5"
            stroke="#10132a"
            strokeWidth="4.5"
          />
          {/* Dizzy X / spiral eyes */}
          <path
            d="M52 86 L60 94 M60 86 L52 94"
            stroke="#10132a"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M80 86 L88 94 M88 86 L80 94"
            stroke="#10132a"
            strokeWidth="4"
            strokeLinecap="round"
          />
          {/* Big red clown nose */}
          <circle cx="70" cy="99" r="9" fill="#ff4d6d" stroke="#10132a" strokeWidth="3.5" />
          <circle cx="67" cy="96" r="2.5" fill="#fff6e5" />
          {/* Silly wavy mouth */}
          <path
            d="M54 109 Q70 116 86 109"
            fill="none"
            stroke="#10132a"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          {/* Hat brim */}
          <rect
            x="34"
            y="68"
            width="72"
            height="12"
            rx="6"
            fill="#ffb703"
            stroke="#10132a"
            strokeWidth="4"
          />
        </motion.svg>
      );

    case "detector-de-mentiras":
      // Retro Detective Magnifying Glass + Mint Truth Checkmark (Detector de Mentiras)
      return (
        <motion.svg
          viewBox="0 0 140 140"
          className={`${sizeClass} drop-shadow-[0_8px_22px_rgba(0,229,195,0.42)]`}
          initial={{ scale: 0.65, rotate: 12 }}
          animate={{ scale: 1, rotate: [0, -4, 3, 0] }}
          transition={{ duration: 1.1, ease: "easeOut" }}
          aria-hidden="true"
        >
          <circle cx="68" cy="68" r="56" fill="#00e5c3" fillOpacity="0.16" />
          {/* Handle */}
          <path
            d="M90 92 L122 124"
            stroke="#10132a"
            strokeWidth="20"
            strokeLinecap="round"
          />
          <path
            d="M90 92 L122 124"
            stroke="#ffb703"
            strokeWidth="12"
            strokeLinecap="round"
          />
          {/* Magnifier outer ring */}
          <circle
            cx="62"
            cy="62"
            r="42"
            fill="#00e5c3"
            stroke="#10132a"
            strokeWidth="5"
          />
          {/* Inner glass lens */}
          <circle
            cx="62"
            cy="62"
            r="31"
            fill="#171b3a"
            stroke="#10132a"
            strokeWidth="4"
          />
          {/* Lens gleam */}
          <path
            d="M42 48 Q48 39 58 38"
            fill="none"
            stroke="#fff6e5"
            strokeWidth="4"
            strokeLinecap="round"
            opacity="0.7"
          />
          {/* Bold Truth Checkmark inside lens */}
          <path
            d="M46 63 L57 74 L79 50"
            fill="none"
            stroke="#00e5c3"
            strokeWidth="8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Radar/Spark accents */}
          <path
            d="M110 26 L114 36 L124 40 L114 44 L110 54 L106 44 L96 40 L106 36 Z"
            fill="#ffb703"
            stroke="#10132a"
            strokeWidth="2.5"
          />
        </motion.svg>
      );

    case "maior-mentiroso":
      // Crowned Villain Mastermind Mask & Twirled Mustache Trophy (Maior Mentiroso da Noite)
      return (
        <motion.svg
          viewBox="0 0 140 140"
          className={`${sizeClass} drop-shadow-[0_8px_22px_rgba(255,77,109,0.45)]`}
          initial={{ scale: 0.65, rotate: -8 }}
          animate={{ scale: 1, rotate: [0, -4, 4, 0] }}
          transition={{ duration: 1.25, ease: "easeOut" }}
          aria-hidden="true"
        >
          <circle cx="70" cy="74" r="56" fill="#ff4d6d" fillOpacity="0.18" />
          {/* Royal Liar Crown perched on top */}
          <path
            d="M44 44 L38 18 L57 30 L70 12 L83 30 L102 18 L96 44 Z"
            fill="#ffb703"
            stroke="#10132a"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <circle cx="70" cy="31" r="4.5" fill="#ff4d6d" stroke="#10132a" strokeWidth="2" />
          {/* Theatrical face silhouette */}
          <ellipse
            cx="70"
            cy="77"
            rx="38"
            ry="34"
            fill="#fff6e5"
            stroke="#10132a"
            strokeWidth="4.5"
          />
          {/* Sleek crimson domino / villain masquerade mask */}
          <path
            d="M24 65 Q46 50 70 61 Q94 50 116 65 Q118 83 95 85 Q80 86 70 77 Q60 86 45 85 Q22 83 24 65 Z"
            fill="#ff4d6d"
            stroke="#10132a"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          {/* Sly angled side-eye lenses */}
          <path
            d="M39 68 Q50 63 60 71 Q50 78 39 74 Z"
            fill="#fff6e5"
            stroke="#10132a"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <circle cx="53" cy="71" r="3.5" fill="#10132a" />
          <path
            d="M101 68 Q90 63 80 71 Q90 78 101 74 Z"
            fill="#fff6e5"
            stroke="#10132a"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <circle cx="94" cy="71" r="3.5" fill="#10132a" />
          {/* Theatrical twirled villain handlebar mustache */}
          <path
            d="M70 86 C62 80 48 82 40 90 C34 95 25 94 24 87 C28 89 32 88 35 84 C32 98 46 101 58 95 C64 92 68 91 70 93 C72 91 76 92 82 95 C94 101 108 98 105 84 C108 88 112 89 116 87 C115 94 106 95 100 90 C92 82 78 80 70 86 Z"
            fill="#10132a"
            stroke="#10132a"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* Cheeky wicked smirk under mustache */}
          <path
            d="M57 101 Q72 108 85 99"
            fill="none"
            stroke="#10132a"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          {/* Golden Trophy Pedestal */}
          <rect
            x="44"
            y="114"
            width="52"
            height="14"
            rx="5"
            fill="#ffb703"
            stroke="#10132a"
            strokeWidth="4"
          />
          {/* Sparkle accents */}
          <path
            d="M22 32 L25 39 L32 42 L25 45 L22 52 L19 45 L12 42 L19 39 Z"
            fill="#ffb703"
            stroke="#10132a"
            strokeWidth="2"
          />
          <circle cx="118" cy="40" r="5" fill="#00e5c3" stroke="#10132a" strokeWidth="2.5" />
        </motion.svg>
      );

    case "rei-do-shot":
      // Crowned Golden Shot Glass with glowing amber liquid & bubbles (Rei do Shot)
      return (
        <motion.svg
          viewBox="0 0 140 140"
          className={`${sizeClass} drop-shadow-[0_8px_22px_rgba(255,183,3,0.45)]`}
          initial={{ rotate: -14, scale: 0.7 }}
          animate={{ rotate: [0, -6, 6, 0], scale: 1 }}
          transition={{ duration: 1.2, ease: "easeOut" }}
          aria-hidden="true"
        >
          <circle cx="70" cy="74" r="56" fill="#ffb703" fillOpacity="0.16" />
          {/* Tilted Royal Crown perched on the shot rim */}
          <path
            d="M44 38 L38 14 L58 26 L70 10 L82 26 L102 14 L96 38 Z"
            fill="#ffb703"
            stroke="#10132a"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <circle cx="70" cy="28" r="4" fill="#ff4d6d" />
          {/* Shot glass outer body */}
          <path
            d="M36 44 H104 L94 118 A10 10 0 0 1 84 126 H56 A10 10 0 0 1 46 118 L36 44 Z"
            fill="#fff6e5"
            stroke="#10132a"
            strokeWidth="5"
            strokeLinejoin="round"
          />
          {/* Amber liquid fill */}
          <path
            d="M42 70 H98 L92 108 H48 L42 70 Z"
            fill="#ffb703"
            stroke="#10132a"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          {/* Glass base highlight */}
          <path
            d="M50 112 H90"
            stroke="#10132a"
            strokeWidth="4"
            strokeLinecap="round"
          />
          {/* Bubbles */}
          <circle cx="62" cy="88" r="4" fill="#fff6e5" />
          <circle cx="78" cy="82" r="3" fill="#fff6e5" />
          <circle cx="72" cy="98" r="3" fill="#fff6e5" />
          {/* Glass vertical gleam */}
          <path
            d="M48 52 L53 102"
            stroke="#fff6e5"
            strokeWidth="4"
            strokeLinecap="round"
            opacity="0.7"
          />
        </motion.svg>
      );
  }
}
