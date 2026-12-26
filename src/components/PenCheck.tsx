import type { CSSProperties } from "react";

// The red pen check, the one memorable mark of the Design direction
// (CLAUDE.md). It mirrors redcheck-landing's PenCheck.astro, so a change to
// the path needs the other repo. The drawing itself is .pen-stroke in
// index.css, which any SVG path with pathLength="1" can use.
interface PenCheckProps {
    animate?: boolean;
    delay?: string;
    duration?: string;
    className?: string;
}

export const PenCheck = ({ animate = false, delay = "0s", duration = "0.3s", className }: PenCheckProps) => (
    <svg
        className={className}
        viewBox="0 0 64 48"
        fill="none"
        aria-hidden="true"
        overflow="visible"
        style={{ "--pen-delay": delay, "--pen-duration": duration } as CSSProperties}
    >
        <path
            className={animate ? "text-boli pen-stroke" : "text-boli"}
            d="M5 27 C 9 29.5, 14 34, 21 42.5 C 28 29, 40 14, 59 4.5"
            pathLength="1"
            stroke="currentColor"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </svg>
);
