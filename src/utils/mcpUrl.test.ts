import { describe, it, expect } from "vitest";
import { connectorUrl } from "./mcpUrl";

describe("connectorUrl", () => {
    it("appends /mcp to the base", () => {
        expect(connectorUrl("https://mcp.example.com")).toBe("https://mcp.example.com/mcp");
    });

    it("returns null without a base", () => {
        expect(connectorUrl(undefined)).toBeNull();
        expect(connectorUrl(null)).toBeNull();
        expect(connectorUrl("")).toBeNull();
    });

    it("removes trailing slashes", () => {
        expect(connectorUrl("https://mcp.example.com/")).toBe("https://mcp.example.com/mcp");
        expect(connectorUrl("https://mcp.example.com///")).toBe("https://mcp.example.com/mcp");
    });
});
