import { useRef, useState, type KeyboardEvent } from "react";
import { Copy, Plug, X } from "lucide-react";
import { toast } from "react-hot-toast";
import { ModalOverlay } from "./ModalOverlay";
import { useLanguage } from "../context/LanguageContext";
import { connectorUrl } from "../utils/mcpUrl";

// Step texts for each assistant (specs/connect-ai-polish.md). Every assistant
// has the same four steps: open, add, sign in, use. The URL is never repeated
// inside a step, it's in the box above. Menu names stay in English, quoted,
// since that's how many users see those products. They mirror
// redcheck-landing's /connect page and must be checked against each product
// whenever its menus change.
const SIGN_IN = {
    es: "Inicia sesión con tu cuenta de RedCheck y permite el acceso.",
    en: "Sign in with your RedCheck account and allow access.",
};

const STEPS = {
    es: {
        claude: [
            'Abre "Settings" y entra en "Connectors".',
            'Pulsa "Add custom connector", llámalo RedCheck y pega la URL de arriba.',
            SIGN_IN.es,
            "En un chat, activa RedCheck en el menú de herramientas y pídele lo que necesites.",
        ],
        chatgpt: [
            'En "Settings", entra en "Apps & Connectors", luego en "Advanced settings", y activa "Developer mode".',
            'Pulsa "Create", llámalo RedCheck, pega la URL de arriba y elige OAuth.',
            SIGN_IN.es,
            "En un chat, elige RedCheck en el menú + y pídele lo que necesites.",
        ],
        gemini: [
            'Abre el menú lateral (☰), pulsa "Customise" y entra en "Connectors".',
            'Pulsa "+ Custom" y pega la URL de arriba en "MCP server URL".',
            SIGN_IN.es,
            'En un chat, pídele lo que necesites, por ejemplo "¿Qué tengo pendiente hoy?".',
        ],
    },
    en: {
        claude: [
            'Open "Settings" and go to "Connectors".',
            'Press "Add custom connector", name it RedCheck and paste the URL above.',
            SIGN_IN.en,
            "In a chat, turn RedCheck on from the tools menu and ask what you need.",
        ],
        chatgpt: [
            'In "Settings", go to "Apps & Connectors", then "Advanced settings", and turn on "Developer mode".',
            'Press "Create", name it RedCheck, paste the URL above and choose OAuth.',
            SIGN_IN.en,
            "In a chat, pick RedCheck from the + menu and ask what you need.",
        ],
        gemini: [
            'Open the side menu (☰), press "Customise" and go to "Connectors".',
            'Press "+ Custom" and paste the URL above into "MCP server URL".',
            SIGN_IN.en,
            `In a chat, ask what you need, e.g. "What's pending today?".`,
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
        footer: "Inicias sesión con tu cuenta de RedCheck. Puedes quitar el acceso cuando quieras en Ajustes, ",
        settings: "Apps conectadas",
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
        footer: "You sign in with your RedCheck account. You can remove access any time in Settings, ",
        settings: "Connected apps",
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
    const cliCommand = `gemini mcp add --transport http redcheck ${url}`;

    const [activeTab, setActiveTab] = useState<TabId>("claude");
    const tabRefs = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});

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
        <ModalOverlay isOpen={isOpen} onClose={onClose} closeOnBackdropClick>
            {(isVisible) => (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={t.title}
                    // color-scheme: a vertical scrollbar on a short screen
                    // follows the theme instead of staying light.
                    className={`bg-white dark:bg-gray-900 dark:[color-scheme:dark] rounded-t-3xl sm:rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto overflow-x-hidden flex flex-col border border-transparent dark:border-gray-800 pb-[env(safe-area-inset-bottom)] sm:pb-0 transition-all duration-200 ${isVisible ? "opacity-100 translate-y-0 sm:scale-100" : "opacity-0 translate-y-full sm:translate-y-0 sm:scale-95"}`}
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

                        {/* Every panel sits in the same grid cell, the hidden ones
                            invisible, so the area is as tall as the tallest panel
                            and the modal never resizes when switching tabs. */}
                        <div className="grid pt-4">
                            {TABS.map((tab) => {
                                const selected = tab.id === activeTab;
                                return (
                                    <div
                                        key={tab.id}
                                        role="tabpanel"
                                        id={`connect-ai-panel-${tab.id}`}
                                        aria-labelledby={`connect-ai-tab-${tab.id}`}
                                        aria-hidden={!selected}
                                        className={`[grid-area:1/1] ${selected ? "" : "invisible"}`}
                                    >
                                        <ol className="list-decimal pl-5 flex flex-col gap-2 text-sm text-gray-600 dark:text-gray-300 leading-relaxed marker:text-gray-400">
                                            {STEPS[lang][tab.id].map((step, index) => (
                                                <li key={index} className="pl-1 break-words">{step}</li>
                                            ))}
                                        </ol>

                                        {tab.id === "gemini" && (
                                            <div className="mt-4 p-3 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50">
                                                <p className="text-xs font-semibold text-gray-600 dark:text-gray-300">{t.cliTitle}</p>
                                                <div className="flex items-start gap-2 mt-2">
                                                    <code className="flex-1 min-w-0 whitespace-normal break-all px-2 py-1.5 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-xs text-gray-700 dark:text-gray-200">
                                                        {cliCommand}
                                                    </code>
                                                    <button
                                                        type="button"
                                                        onClick={() => void copy(cliCommand)}
                                                        aria-label={t.copyCommand}
                                                        title={t.copyCommand}
                                                        tabIndex={selected ? 0 : -1}
                                                        className={copyButtonClass}
                                                    >
                                                        <Copy size={14} />
                                                    </button>
                                                </div>
                                                <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">{t.cliAuth}</p>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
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
