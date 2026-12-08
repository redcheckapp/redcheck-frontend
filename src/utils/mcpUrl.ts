// The connector URL users paste into Claude, ChatGPT or Gemini: the public
// redcheck-mcp base URL plus /mcp. Null when no base is configured.
export const connectorUrl = (base?: string | null): string | null =>
    base ? `${base.replace(/\/+$/, "")}/mcp` : null;
