import type { SVGProps } from "react";

export function ShotGlassIcon({
  className = "h-5 w-5",
  ...props
}: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {/* Tapered shot glass outline */}
      <path d="M5 3h14l-1.9 16.2A2 2 0 0 1 15.1 21H8.9a2 2 0 0 1-2-1.8L5 3Z" />
      {/* Liquid surface */}
      <path d="M6.2 10h11.6" />
      {/* Thick glass base line */}
      <path d="M7.6 17.5h8.8" />
    </svg>
  );
}
