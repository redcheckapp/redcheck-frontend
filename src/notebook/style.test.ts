import { describe, expect, it } from "vitest";

const load = (files: Record<string, unknown>) => Object.entries(files as Record<string, string>);
const notebook = load(import.meta.glob(["./*.{ts,tsx}", "!./*.test.{ts,tsx}"], { query: "?raw", import: "default", eager: true }));
const legacy = load(import.meta.glob("../legacy/*.{ts,tsx}", { query: "?raw", import: "default", eager: true }));

const matching = (files: [string, string][], pattern: RegExp) => files.filter(([, source]) => pattern.test(source)).map(([file]) => file);

describe("the two interfaces", () => {
    it("don't import from each other", () => {
        expect(notebook.length).toBeGreaterThan(5);
        expect(legacy.length).toBeGreaterThan(5);
        expect(matching(notebook, /["'][^"']*\/legacy\//)).toEqual([]);
        expect(matching(legacy, /["'][^"']*\/notebook\//)).toEqual([]);
    });

    // One rule per task; a line under every line of text saturated the page.
    it("leave no ruled paper in Cuaderno", () => {
        expect(matching(notebook, /rc-ruled|--rc-line|--rc-paper-rule/)).toEqual([]);
    });

    it("keep Legacy's look out of Cuaderno", () => {
        expect(matching(notebook, /\brounded-2xl\b|\buppercase\b|\bbg-gradient|\bgray-/)).toEqual([]);
    });
});
