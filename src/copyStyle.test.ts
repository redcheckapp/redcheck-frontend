import { describe, it, expect } from "vitest";
import ts from "typescript";

// Copy style (spec: specs/copy-purge.md). Every user-facing string in src/:
//  1. no long dashes (— or –),
//  2. straight double quotes, never « or »,
//     and no → for menu paths (write "Open X and go to Y"); a key hint
//     like "(→)" is fine,
//  3. translations, Connect AI steps and JSX text at most MAX_LENGTH chars.
// Comments aren't string literals, so they never trip this.

const MAX_LENGTH = 160;
const FORBIDDEN = /[—–«»→]/;
const KEY_HINT = /\([←→]\)/g;

// Objects whose string values are copy, checked for length at any depth.
const COPY_OBJECTS = new Set(["translations", "STEPS"]);

// Files exempt from the length rule only (rules 1 and 2 still apply).
const LENGTH_ALLOW_LIST: Record<string, string> = {
    "./pages/TermsPage.tsx": "legal text keeps its content",
    "./pages/PrivacyPage.tsx": "legal text keeps its content",
};

export interface CopyIssue {
    file: string;
    line: number;
    rule: "dash-or-quote" | "too-long";
    text: string;
}

const insideCopyObject = (node: ts.Node): boolean => {
    for (let current: ts.Node | undefined = node.parent; current; current = current.parent) {
        if (ts.isVariableDeclaration(current) && ts.isIdentifier(current.name)) {
            return COPY_OBJECTS.has(current.name.text);
        }
    }
    return false;
};

export const checkSource = (file: string, source: string): CopyIssue[] => {
    const kind = file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
    const sourceFile = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, kind);
    const issues: CopyIssue[] = [];
    const checkLength = !(file in LENGTH_ALLOW_LIST);

    const report = (node: ts.Node, rule: CopyIssue["rule"], text: string) => {
        const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
        issues.push({ file, line: line + 1, rule, text });
    };

    const visit = (node: ts.Node) => {
        let text: string | null = null;
        let isCopy = false;

        if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
            text = node.text;
            isCopy = insideCopyObject(node);
        } else if (ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
            text = node.text;
            isCopy = insideCopyObject(node);
        } else if (ts.isJsxText(node)) {
            text = node.text.replace(/\s+/g, " ").trim();
            isCopy = true;
        }

        if (text) {
            if (FORBIDDEN.test(text.replace(KEY_HINT, ""))) report(node, "dash-or-quote", text);
            if (checkLength && isCopy && text.length > MAX_LENGTH) report(node, "too-long", text);
        }
        ts.forEachChild(node, visit);
    };

    visit(sourceFile);
    return issues;
};

const sources = import.meta.glob(["./**/*.{ts,tsx}", "!./**/*.test.{ts,tsx}", "!./test/**"], {
    query: "?raw",
    import: "default",
    eager: true,
}) as Record<string, string>;

describe("copy style", () => {
    it("has no long dashes, angle quotes or over-long texts in src", () => {
        const issues = Object.entries(sources).flatMap(([file, source]) => checkSource(file, source));
        const listing = issues
            .map((issue) => `${issue.file}:${issue.line} [${issue.rule}] ${issue.text.slice(0, 120)}`)
            .join("\n");
        expect(issues.length, `\n${listing}\n`).toBe(0);
    });

    it("catches each rule", () => {
        const long = "a".repeat(MAX_LENGTH + 1);
        const source = [
            `const translations = { es: { a: "uno — dos", b: "di «hola»", c: "${long}" } };`,
            `const other = { d: "${long}", e: "Settings → Apps", f: "Next (→)" };`,
            "// a comment — with a dash is fine",
        ].join("\n");
        const issues = checkSource("./x.ts", source);
        expect(issues.map((issue) => issue.rule)).toEqual(["dash-or-quote", "dash-or-quote", "too-long", "dash-or-quote"]);
    });

    it("exempts the legal pages from the length rule only", () => {
        const long = "a".repeat(MAX_LENGTH + 1);
        const source = `const translations = { es: { a: "${long}", b: "x — y" } };`;
        const issues = checkSource("./pages/TermsPage.tsx", source);
        expect(issues.map((issue) => issue.rule)).toEqual(["dash-or-quote"]);
    });
});
