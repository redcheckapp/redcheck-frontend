import api from "./axiosConfig";
import type { McpTokenResponse } from "../types";

// Apps connected through redcheck-mcp, most recent first (the backend orders
// them and only returns tokens that are still valid).
export const getMcpTokens = async (): Promise<McpTokenResponse[]> => {
    const response = await api.get("/mcp-tokens");
    return response.data;
};

export const revokeMcpToken = async (tokenId: number): Promise<void> => {
    await api.delete(`/mcp-tokens/${tokenId}`);
};
