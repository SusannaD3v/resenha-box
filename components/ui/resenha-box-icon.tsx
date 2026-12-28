interface ResenhaBoxIconProps {
  size?: number | string;
  className?: string;
  withBackground?: boolean;
}

export function ResenhaBoxIcon({
  size = 64,
  className = "",
  withBackground = true,
}: ResenhaBoxIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      width={size}
      height={size}
      fill="none"
      className={className}
      role="img"
      aria-label="Resenha Box"
    >
      {/* 1. Optional deep midnight indigo rounded background */}
      {withBackground && (
        <rect x="0" y="0" width="512" height="512" rx="112" fill="#0e1026" />
      )}

      {/* 2a. Isometric open box — back flaps (behind flame) */}
      <polygon
        points="142,306 256,250 214,206 100,260"
        fill="#f59e0b"
        stroke="#0e1026"
        strokeWidth="12"
        strokeLinejoin="round"
      />
      <polygon
        points="256,250 370,306 412,260 298,206"
        fill="#fb8500"
        stroke="#0e1026"
        strokeWidth="12"
        strokeLinejoin="round"
      />

      {/* Dark box interior cavity */}
      <polygon
        points="256,250 370,306 256,362 142,306"
        fill="#0e1026"
      />

      {/* 3. Stylized 3-layer fluid flame rising from inside the open box */}
      {/* Outer golden flame */}
      <path
        d="M256 356 C188 356 164 300 176 244 C183 212 199 194 205 170 C212 192 222 204 226 184 C232 150 245 114 260 90 C276 122 296 150 314 186 C334 224 344 274 328 316 C315 344 288 356 256 356 Z"
        fill="#ffb703"
      />
      {/* Mid glowing amber-gold flame */}
      <path
        d="M256 352 C210 352 192 310 202 266 C208 238 224 222 232 198 C240 174 248 152 258 136 C272 162 290 192 300 226 C310 264 306 312 288 336 C278 348 268 352 256 352 Z"
        fill="#ffd166"
      />
      {/* Bright warm-cream inner core */}
      <path
        d="M256 346 C228 346 218 318 224 288 C230 260 244 234 257 208 C272 234 284 262 286 292 C288 322 276 346 256 346 Z"
        fill="#fff6e5"
      />

      {/* 2b. Isometric open box — front faces & outward front flaps (in front of flame base) */}
      <polygon
        points="142,306 256,362 256,454 142,398"
        fill="#ffb703"
        stroke="#0e1026"
        strokeWidth="12"
        strokeLinejoin="round"
      />
      <polygon
        points="256,362 370,306 370,398 256,454"
        fill="#f59e0b"
        stroke="#0e1026"
        strokeWidth="12"
        strokeLinejoin="round"
      />
      {/* Front-left open flap */}
      <polygon
        points="142,306 256,362 206,396 92,340"
        fill="#ffd166"
        stroke="#0e1026"
        strokeWidth="12"
        strokeLinejoin="round"
      />
      {/* Front-right open flap */}
      <polygon
        points="256,362 370,306 420,340 306,396"
        fill="#fb8500"
        stroke="#0e1026"
        strokeWidth="12"
        strokeLinejoin="round"
      />

      {/* 4. Cheeky speech bubble overlapping right side of the flame */}
      <path
        d="M358 134 C404 134 440 162 440 198 C440 234 404 262 358 262 C345 262 332 259 321 255 L286 274 L298 240 C284 229 276 214 276 198 C276 162 312 134 358 134 Z"
        fill="#fff6e5"
        stroke="#0e1026"
        strokeWidth="14"
        strokeLinejoin="round"
      />
      {/* Raised left eyebrow */}
      <path
        d="M312 175 Q329 162 344 173"
        stroke="#0e1026"
        strokeWidth="7.5"
        strokeLinecap="round"
        fill="none"
      />
      {/* Open left eye */}
      <circle cx="329" cy="193" r="8.5" fill="#0e1026" />
      {/* Winking right eye ("<") */}
      <path
        d="M398 182 L375 193 L398 204"
        stroke="#0e1026"
        strokeWidth="8"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* Sly asymmetric smirk */}
      <path
        d="M324 220 Q358 240 394 214"
        stroke="#0e1026"
        strokeWidth="8"
        strokeLinecap="round"
        fill="none"
      />

      {/* 5. Geometric energy sparks around top & sides */}
      {/* 4-point stars */}
      <path
        d="M144 106 Q144 128 166 128 Q144 128 144 150 Q144 128 122 128 Q144 128 144 106 Z"
        fill="#ffb703"
      />
      <path
        d="M324 72 Q324 89 341 89 Q324 89 324 106 Q324 89 307 89 Q324 89 324 72 Z"
        fill="#fff6e5"
      />
      <path
        d="M94 200 Q94 214 108 214 Q94 214 94 228 Q94 214 80 214 Q94 214 94 200 Z"
        fill="#fff6e5"
      />
      <path
        d="M448 238 Q448 251 461 251 Q448 251 448 264 Q448 251 435 251 Q448 251 448 238 Z"
        fill="#ffb703"
      />

      {/* Radial angled dashes */}
      <line
        x1="186"
        y1="96"
        x2="173"
        y2="74"
        stroke="#fff6e5"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <line
        x1="384"
        y1="112"
        x2="404"
        y2="94"
        stroke="#ffb703"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <line
        x1="122"
        y1="176"
        x2="98"
        y2="167"
        stroke="#ffb703"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <line
        x1="434"
        y1="292"
        x2="456"
        y2="300"
        stroke="#fff6e5"
        strokeWidth="10"
        strokeLinecap="round"
      />

      {/* Energy dots (including 1 subtle electric mint accent) */}
      <circle cx="216" cy="76" r="7" fill="#ffb703" />
      <circle cx="438" cy="150" r="7" fill="#fff6e5" />
      <circle cx="114" cy="272" r="8" fill="#00e5c3" />
    </svg>
  );
}
