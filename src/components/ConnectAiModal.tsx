import { useRef, useState, type KeyboardEvent } from "react";
import { Copy, Plug, X } from "lucide-react";
import { toast } from "react-hot-toast";
import { ModalOverlay } from "./ModalOverlay";
import { useLanguage } from "../context/LanguageContext";
import { connectorUrl } from "../utils/mcpUrl";

// Step texts for each assistant. They mirror redcheck-landing's /connect
// page and must be checked against each product whenever its menus change.
// "{url}" is replaced by the connector URL.
const STEPS = {
    es: {
        claude: [
            "Ajustes (Settings) → Connectors → «Add custom connector».",
            "Name: RedCheck. URL: {url}",
            "Pulsa Connect, inicia sesión con tu cuenta de RedCheck y permite el acceso.",
            "En un chat, activa RedCheck desde el menú de herramientas.",
        ],
        chatgpt: [
            "Ajustes (Settings) → Apps & Connectors → Advanced settings → activa Developer mode.",
            "Crea un conector. Name: RedCheck. URL: {url}. Authentication: OAuth.",
            "Inicia sesión con tu cuenta de RedCheck y permite el acceso.",
            "En un chat, elige RedCheck en el menú +.",
        ],
        gemini: [
            "Abre el menú lateral (el icono de dos líneas, arriba a la izquierda) → Customise → Connectors.",
            "Junto a la barra de búsqueda de conectores, pulsa «+ Custom».",
            "En «Connect to an MCP server», pega {url} en «MCP server URL».",
            "Inicia sesión con tu cuenta de RedCheck y permite el acceso.",
            "Pregúntale algo, por ejemplo: «¿Qué tengo pendiente hoy en RedCheck?».",
        ],
    },
    en: {
        claude: [
            "Settings → Connectors → \"Add custom connector\".",
            "Name: RedCheck. URL: {url}",
            "Press Connect, sign in with your RedCheck account and allow access.",
            "In a chat, turn RedCheck on from the tools menu.",
        ],
        chatgpt: [
            "Settings → Apps & Connectors → Advanced settings → turn on Developer mode.",
            "Create a connector. Name: RedCheck. URL: {url}. Authentication: OAuth.",
            "Sign in with your RedCheck account and allow access.",
            "In a chat, choose RedCheck from the + menu.",
        ],
        gemini: [
            "Open the side menu (the two-line icon, top left) → Customise → Connectors.",
            "Next to the connectors search bar, press \"+ Custom\".",
            "In \"Connect to an MCP server\", paste {url} into \"MCP server URL\".",
            "Sign in with your RedCheck account and allow access.",
            "Ask it something, e.g. \"What do I have pending today in RedCheck?\"",
        ],
    },
};

const translations = {
    es: {
        title: "Usa RedCheck desde tu IA",
        pitch: "Pídele a Claude, ChatGPT o Gemini que te organice la semana, cree tareas a partir de una lista o te prepare el plan del día.",
        urlLabel: "URL del conector",
        copy: "Copiar URL",
        copyCommand: "Copiar comando",
        copied: "Copiado",
        close: "Cerrar",
        assistants: "Asistente",
        planNote: "Depende de tu plan: no todos los planes de cada asistente permiten añadir conectores.",
        cliTitle: "¿Usas Gemini CLI?",
        cliAuth: "Después ejecuta /mcp auth redcheck dentro de gemini para iniciar sesión.",
        footer: "Inicias sesión con tu cuenta de RedCheck. Puedes quitar el acceso cuando quieras en ",
        settings: "Ajustes → Apps conectadas",
    },
    en: {
        title: "Use RedCheck from your AI",
        pitch: "Ask Claude, ChatGPT or Gemini to plan your week, turn a list into tasks or prepare your day.",
        urlLabel: "Connector URL",
        copy: "Copy URL",
        copyCommand: "Copy command",
        copied: "Copied",
        close: "Close",
        assistants: "Assistant",
        planNote: "Availability depends on your plan: not every plan of each assistant allows custom connectors.",
        cliTitle: "Using Gemini CLI?",
        cliAuth: "Then run /mcp auth redcheck inside gemini to sign in.",
        footer: "You sign in with your RedCheck account. You can remove access any time in ",
        settings: "Settings → Connected apps",
    },
};

const TABS = [
    { id: "claude", label: "Claude" },
    { id: "chatgpt", label: "ChatGPT" },
    { id: "gemini", label: "Gemini" },
] as const;

type TabId = (typeof TABS)[number]["id"];

interface ConnectAiModalProps {
    isOpen: boolean;
    onClose: () => void;
    onOpenSettings: () => void;
    // The public redcheck-mcp base URL.
    mcpUrl?: string;
}

// Guide that explains how to connect Claude, ChatGPT or Gemini to RedCheck.
export const ConnectAiModal = ({
    isOpen,
    onClose,
    onOpenSettings,
    mcpUrl = import.meta.env.VITE_MCP_URL,
}: ConnectAiModalProps) => {
    const { language } = useLanguage();
    const lang = language === "es" ? "es" : "en";
    const t = translations[lang];
    const url = connectorUrl(mcpUrl) ?? "";

    const [activeTab, setActiveTab] = useState<TabId>("claude");
    const tabRefs = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});

    const steps = STEPS[lang][activeTab].map((step) => step.replace("{url}", url));
    const cliCommand = `gemini mcp add --transport http redcheck ${url}`;

    const copy = async (text: string) => {
        try {
            await navigator.clipboard.writeText(text);
            toast.success(t.copied);
        } catch {
            // Clipboard can be unavailable; the text is on screen to copy by hand.
        }
    };

    const selectTab = (index: number) => {
        const next = TABS[(index + TABS.length) % TABS.length].id;
        setActiveTab(next);
        tabRefs.current[next]?.focus();
    };

    const handleTabKeyDown = (event: KeyboardEvent, index: number) => {
        if (event.key === "ArrowRight") selectTab(index + 1);
        else if (event.key === "ArrowLeft") selectTab(index - 1);
        else if (event.key === "Home") selectTab(0);
        else if (event.key === "End") selectTab(TABS.length - 1);
        else return;
        event.preventDefault();
    };

    const handleOpenSettings = () => {
        onClose();
        onOpenSettings();
    };

    const copyButtonClass =
        "shrink-0 p-2 rounded-lg text-gray-500 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors";

    return (
        <ModalOverlay isOpen={isOpen} onClose={onClose}>
            {(isVisible) => (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={t.title}
                    className={`bg-white dark:bg-gray-900 rounded-t-3xl sm:rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto flex flex-col border border-transparent dark:border-gray-800 pb-[env(safe-area-inset-bottom)] sm:pb-0 transition-all duration-200 ${isVisible ? "opacity-100 translate-y-0 sm:scale-100" : "opacity-0 translate-y-full sm:translate-y-0 sm:scale-95"}`}
                >
                    <div className="flex items-start gap-3 px-5 pt-5">
                        <div className="shrink-0 w-9 h-9 rounded-xl flex items-center justify-center bg-red-50 dark:bg-red-900/30 text-[#cc2229] dark:text-red-400">
                            <Plug size={18} />
                        </div>
                        <div className="flex-1 min-w-0">
                            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 tracking-tight">{t.title}</h2>
                            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 leading-relaxed">{t.pitch}</p>
                        </div>
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label={t.close}
                            className="shrink-0 p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                        >
                            <X size={18} />
                        </button>
                    </div>

                    <div className="px-5 pt-4">
                        <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{t.urlLabel}</p>
                        <div className="flex items-center gap-2 mt-2">
                            <code className="flex-1 min-w-0 truncate px-2 py-1.5 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs text-gray-700 dark:text-gray-200">
                                {url}
                            </code>
                            <button
                                type="button"
                                onClick={() => void copy(url)}
                                aria-label={t.copy}
                                title={t.copy}
                                className={copyButtonClass}
                            >
                                <Copy size={14} />
                            </button>
                        </div>
                    </div>

                    <div className="px-5 pt-4">
                        <div
                            role="tablist"
                            aria-label={t.assistants}
                            className="flex gap-1 p-1 rounded-xl bg-gray-100 dark:bg-gray-800"
                        >
                            {TABS.map((tab, index) => {
                                const selected = tab.id === activeTab;
                                return (
                                    <button
                                        key={tab.id}
                                        ref={(el) => {
                                            tabRefs.current[tab.id] = el;
                                        }}
                                        type="button"
                                        role="tab"
                                        id={`connect-ai-tab-${tab.id}`}
                                        aria-selected={selected}
                                        aria-controls={`connect-ai-panel-${tab.id}`}
                                        tabIndex={selected ? 0 : -1}
                                        onClick={() => setActiveTab(tab.id)}
                                        onKeyDown={(event) => handleTabKeyDown(event, index)}
                                        className={`flex-1 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                                            selected
                                                ? "bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm"
                                                : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                                        }`}
                                    >
                                        {tab.label}
                                    </button>
                                );
                            })}
                        </div>

                        <div
                            role="tabpanel"
                            id={`connect-ai-panel-${activeTab}`}
                            aria-labelledby={`connect-ai-tab-${activeTab}`}
                            className="pt-4"
                        >
                            <ol className="list-decimal pl-5 flex flex-col gap-2 text-sm text-gray-600 dark:text-gray-300 leading-relaxed marker:text-gray-400">
                                {steps.map((step, index) => (
                                    <li key={index} className="pl-1 break-words">{step}</li>
                                ))}
                            </ol>

                            {activeTab === "gemini" && (
                                <div className="mt-4 p-3 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50">
                                    <p className="text-xs font-semibold text-gray-600 dark:text-gray-300">{t.cliTitle}</p>
                                    <div className="flex items-center gap-2 mt-2">
                                        <code className="flex-1 min-w-0 overflow-x-auto whitespace-nowrap px-2 py-1.5 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-xs text-gray-700 dark:text-gray-200">
                                            {cliCommand}
                                        </code>
                                        <button
                                            type="button"
                                            onClick={() => void copy(cliCommand)}
                                            aria-label={t.copyCommand}
                                            title={t.copyCommand}
                                            className={copyButtonClass}
                                        >
                                            <Copy size={14} />
                                        </button>
                                    </div>
                                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">{t.cliAuth}</p>
                                </div>
                            )}
                        </div>

                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-4">{t.planNote}</p>
                    </div>

                    <p className="px-5 pt-4 pb-5 text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
                        {t.footer}
                        <button
                            type="button"
                            onClick={handleOpenSettings}
                            className="font-medium text-[#cc2229] dark:text-red-400 hover:underline"
                        >
                            {t.settings}
                        </button>
                        .
                    </p>
                </div>
            )}
        </ModalOverlay>
    );
};
