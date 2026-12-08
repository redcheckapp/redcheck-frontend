import { useCallback, useEffect, useState } from "react";
import { Bot, Copy } from "lucide-react";
import { toast } from "react-hot-toast";
import { useLanguage } from "../context/LanguageContext";
import { useConfirm } from "../context/ConfirmContext";
import { getMcpTokens, revokeMcpToken } from "../api/mcpTokenApi";
import type { McpTokenResponse } from "../types";
import { connectorUrl as buildConnectorUrl } from "../utils/mcpUrl";

const translations = {
    es: {
        title: "Apps conectadas",
        desc: "Apps como Claude o ChatGPT que pueden usar tu RedCheck.",
        connected: "Conectada el {date}",
        lastUsed: "Último uso: {date}",
        neverUsed: "Sin usar",
        expires: "Caduca el {date}",
        revoke: "Revocar",
        revokeTitle: "¿Revocar acceso?",
        revokeMessage: "{name} perderá el acceso a tu RedCheck. Podrás volver a conectarla cuando quieras.",
        revoked: "{name} ya no tiene acceso",
        revokeError: "No se pudo revocar el acceso",
        empty: "Ninguna app conectada.",
        howTo: "Para conectar Claude, ChatGPT o Gemini, añade un conector con esta URL:",
        showGuide: "Ver cómo conectar",
        copy: "Copiar URL",
        copied: "URL copiada",
        loadError: "No se pudieron cargar las apps conectadas.",
        retry: "Reintentar",
    },
    en: {
        title: "Connected apps",
        desc: "Apps like Claude or ChatGPT that can use your RedCheck.",
        connected: "Connected on {date}",
        lastUsed: "Last used: {date}",
        neverUsed: "Never used",
        expires: "Expires on {date}",
        revoke: "Revoke",
        revokeTitle: "Revoke access?",
        revokeMessage: "{name} will lose access to your RedCheck. You can connect it again at any time.",
        revoked: "{name} no longer has access",
        revokeError: "Couldn't revoke access",
        empty: "No apps connected.",
        howTo: "To connect Claude, ChatGPT or Gemini, add a connector with this URL:",
        showGuide: "How to connect",
        copy: "Copy URL",
        copied: "URL copied",
        loadError: "Couldn't load your connected apps.",
        retry: "Retry",
    },
};

const fill = (template: string, values: Record<string, string>) =>
    template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");

interface ConnectedAppsSectionProps {
    // The public redcheck-mcp base URL. Without it the empty state only says
    // that nothing is connected.
    mcpUrl?: string;
    // Opens the step-by-step guide (ConnectAiModal). Without it the empty
    // state has no "How to connect" button.
    onShowGuide?: () => void;
}

// Settings section listing the apps connected through redcheck-mcp (backend
// MCP tokens), each revocable. Mounted only while SettingsModal is open, so
// it loads then and not with the dashboard.
export const ConnectedAppsSection = ({ mcpUrl = import.meta.env.VITE_MCP_URL, onShowGuide }: ConnectedAppsSectionProps) => {
    const { language } = useLanguage();
    const confirm = useConfirm();
    const t = translations[language as keyof typeof translations];
    const locale = language === "es" ? "es-ES" : "en-US";

    const [tokens, setTokens] = useState<McpTokenResponse[]>([]);
    const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
    const [revokingId, setRevokingId] = useState<number | null>(null);

    const load = useCallback(async () => {
        setStatus("loading");
        try {
            setTokens(await getMcpTokens());
            setStatus("ready");
        } catch {
            setStatus("error");
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    // The API sends local (Europe/Madrid) date-times with no offset.
    const formatDate = (value: string) =>
        new Date(value).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });

    const handleRevoke = async (token: McpTokenResponse) => {
        const ok = await confirm({
            title: t.revokeTitle,
            message: fill(t.revokeMessage, { name: token.name }),
            confirmLabel: t.revoke,
        });
        if (!ok) return;
        setRevokingId(token.id);
        try {
            await revokeMcpToken(token.id);
            setTokens((current) => current.filter((item) => item.id !== token.id));
            toast.success(fill(t.revoked, { name: token.name }));
        } catch {
            toast.error(t.revokeError);
        } finally {
            setRevokingId(null);
        }
    };

    const connectorUrl = buildConnectorUrl(mcpUrl);

    const handleCopy = async () => {
        if (!connectorUrl) return;
        try {
            await navigator.clipboard.writeText(connectorUrl);
            toast.success(t.copied);
        } catch {
            // Clipboard can be unavailable (insecure context, permissions);
            // the URL is on screen to copy by hand.
        }
    };

    return (
        <div className="flex flex-col gap-3 pt-4 border-t border-gray-100 dark:border-gray-800 transition-colors">
            <div>
                <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{t.title}</h3>
                <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">{t.desc}</p>
            </div>

            {status === "loading" && (
                <div className="flex flex-col gap-2 animate-pulse" aria-hidden="true" data-testid="connected-apps-loading">
                    <div className="h-16 rounded-xl bg-gray-100 dark:bg-gray-800" />
                    <div className="h-16 rounded-xl bg-gray-100 dark:bg-gray-800" />
                </div>
            )}

            {status === "error" && (
                <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50">
                    <p className="text-sm text-gray-600 dark:text-gray-300">{t.loadError}</p>
                    <button
                        type="button"
                        onClick={() => void load()}
                        className="shrink-0 px-3 py-1.5 rounded-lg text-sm font-medium bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors active:scale-95"
                    >
                        {t.retry}
                    </button>
                </div>
            )}

            {status === "ready" && tokens.length === 0 && (
                <div className="p-3 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50">
                    <p className="text-sm text-gray-600 dark:text-gray-300">{t.empty}</p>
                    {connectorUrl && (
                        <>
                            <p className="text-xs text-gray-500 dark:text-gray-500 mt-2">{t.howTo}</p>
                            <div className="flex items-center gap-2 mt-2">
                                <code className="flex-1 min-w-0 truncate px-2 py-1.5 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-xs text-gray-700 dark:text-gray-200">
                                    {connectorUrl}
                                </code>
                                <button
                                    type="button"
                                    onClick={() => void handleCopy()}
                                    aria-label={t.copy}
                                    title={t.copy}
                                    className="shrink-0 p-2 rounded-lg text-gray-500 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                                >
                                    <Copy size={14} />
                                </button>
                            </div>
                            {onShowGuide && (
                                <button
                                    type="button"
                                    onClick={onShowGuide}
                                    className="mt-3 px-3 py-1.5 rounded-lg text-sm font-medium bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors active:scale-95"
                                >
                                    {t.showGuide}
                                </button>
                            )}
                        </>
                    )}
                </div>
            )}

            {status === "ready" && tokens.length > 0 && (
                <ul className="flex flex-col gap-2">
                    {tokens.map((token) => (
                        <li
                            key={token.id}
                            className="flex items-center justify-between gap-3 p-3 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50"
                        >
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="shrink-0 w-9 h-9 rounded-lg flex items-center justify-center bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-gray-500 dark:text-gray-400">
                                    <Bot size={16} />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-sm font-medium text-gray-700 dark:text-gray-200 truncate">{token.name}</p>
                                    <p className="text-xs text-gray-500 dark:text-gray-500 mt-0.5">
                                        {fill(t.connected, { date: formatDate(token.createdAt) })}
                                        {" · "}
                                        {token.lastUsedAt
                                            ? fill(t.lastUsed, { date: formatDate(token.lastUsedAt) })
                                            : t.neverUsed}
                                    </p>
                                    <p className="text-xs text-gray-500 dark:text-gray-500">
                                        {fill(t.expires, { date: formatDate(token.expiresAt) })}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => void handleRevoke(token)}
                                disabled={revokingId === token.id}
                                aria-label={`${t.revoke} ${token.name}`}
                                className="shrink-0 px-3 py-1.5 rounded-lg text-sm font-medium bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors active:scale-95 disabled:opacity-50"
                            >
                                {t.revoke}
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
};
