import { useEffect, useState } from "react";
import { Plug, X } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { getMcpTokens } from "../api/mcpTokenApi";

export const CONNECT_AI_DISMISSED_KEY = "rc_connect_ai_dismissed";

const translations = {
    es: {
        text: "Nuevo: usa RedCheck desde Claude, ChatGPT o Gemini",
        show: "Ver cómo",
        dismiss: "Cerrar aviso",
    },
    en: {
        text: "New: use RedCheck from Claude, ChatGPT or Gemini",
        show: "Show me",
        dismiss: "Dismiss",
    },
};

const isDismissed = () => {
    try {
        return localStorage.getItem(CONNECT_AI_DISMISSED_KEY) === "1";
    } catch {
        return false;
    }
};

interface ConnectAiCardProps {
    onShowGuide: () => void;
    isDemoAccount: boolean;
    mcpUrl?: string;
}

// Dismissible dashboard card pointing at the Connect AI guide. Shown only
// while the user has no connected app, hasn't dismissed it, and the MCP URL
// is configured. Makes one GET /mcp-tokens, and only while it could show.
export const ConnectAiCard = ({
    onShowGuide,
    isDemoAccount,
    mcpUrl = import.meta.env.VITE_MCP_URL,
}: ConnectAiCardProps) => {
    const { language } = useLanguage();
    const t = translations[language as keyof typeof translations];

    const [dismissed, setDismissed] = useState(isDismissed);
    const [hasNoTokens, setHasNoTokens] = useState(false);

    const couldShow = Boolean(mcpUrl) && !isDemoAccount && !dismissed;

    useEffect(() => {
        if (!couldShow) return;
        let cancelled = false;
        getMcpTokens()
            .then((tokens) => {
                if (!cancelled) setHasNoTokens(tokens.length === 0);
            })
            .catch(() => {
                // A failed request just keeps the card hidden.
            });
        return () => {
            cancelled = true;
        };
    }, [couldShow]);

    const handleDismiss = () => {
        try {
            localStorage.setItem(CONNECT_AI_DISMISSED_KEY, "1");
        } catch {
            // Storage unavailable: hide it for this session only.
        }
        setDismissed(true);
    };

    if (!couldShow || !hasNoTokens) return null;

    return (
        <div className="flex items-center gap-3 px-4 py-3 rounded-2xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 animate-soft-fade">
            <div className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center bg-red-50 dark:bg-red-900/30 text-[#cc2229] dark:text-red-400">
                <Plug size={16} />
            </div>
            <p className="flex-1 min-w-0 text-sm text-gray-700 dark:text-gray-200">{t.text}</p>
            <button
                type="button"
                onClick={onShowGuide}
                className="shrink-0 px-3 py-1.5 rounded-lg text-sm font-medium bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors active:scale-95"
            >
                {t.show}
            </button>
            <button
                type="button"
                onClick={handleDismiss}
                aria-label={t.dismiss}
                title={t.dismiss}
                className="shrink-0 p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            >
                <X size={16} />
            </button>
        </div>
    );
};
