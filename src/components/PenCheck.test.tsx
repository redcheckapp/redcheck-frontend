import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { PenCheck } from "./PenCheck";

// The same path as redcheck-landing's PenCheck.astro; change both or neither.
const LANDING_PATH = "M5 27 C 9 29.5, 14 34, 21 42.5 C 28 29, 40 14, 59 4.5";

describe("PenCheck", () => {
    it("draws the landing's path", () => {
        const { container } = render(<PenCheck />);
        expect(container.querySelector("svg")).toHaveAttribute("viewBox", "0 0 64 48");
        expect(container.querySelector("path")).toHaveAttribute("d", LANDING_PATH);
    });

    it("is shown whole when not animated", () => {
        // .pen-stroke is what hides the path until its animation starts.
        const { container } = render(<PenCheck />);
        expect(container.querySelector("path")).not.toHaveClass("pen-stroke");
    });

    it("draws itself with its delay and duration when animated", () => {
        const { container } = render(<PenCheck animate delay="0.2s" duration="0.5s" />);
        expect(container.querySelector("path")).toHaveClass("pen-stroke");
        const svg = container.querySelector("svg");
        expect(svg?.style.getPropertyValue("--pen-delay")).toBe("0.2s");
        expect(svg?.style.getPropertyValue("--pen-duration")).toBe("0.5s");
    });

    it("is decoration for screen readers", () => {
        const { container } = render(<PenCheck />);
        expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    });
});
