import { X, Trash2, Moon, Sun, MessageSquarePlus, ChevronRight, KeyRound, UserRound, Gauge } from "lucide-react";
import { toast } from "react-hot-toast";
import { useTheme } from "../context/ThemeContext";
import { useLanguage } from "../context/LanguageContext";
import { useAccessibility, type ColorblindMode } from "../context/AccessibilityContext";
import { useCheckboxStyle, type CheckboxStyle, type CheckboxIcon } from "../context/CheckboxStyleContext";
import { useUiPreferences } from "../context/UiPreferencesContext";
import { canChooseUi } from "../utils/uiRelease";
import { checkboxShapeClass } from "../utils/checkboxShapes";
import { CHECKBOX_ICON_COMPONENTS } from "../utils/checkboxIcons";
import { ModalOverlay } from "./ModalOverlay";
import { FontSizeSlider } from "./FontSizeSlider";
import { ToggleSwitch } from "./ToggleSwitch";
import { ConnectedAppsSection } from "./ConnectedAppsSection";
import { triggerHapticFeedback } from "../utils/feedback";
import { useSwipeToDismiss } from "../hooks/useSwipeToDismiss";

interface SettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
    handleDeleteAccount: () => void;
    userEmail: string;
    alias: string;
    onOpenEditAlias: () => void;
    hasPassword: boolean;
    onOpenChangePassword: () => void;
    remindersEnabled: boolean;
    onToggleReminders: () => void;
    taskFeedbackEnabled: boolean;
    onToggleTaskFeedback: () => void;
    showTasksInCalendar: boolean;
    onToggleShowTasksInCalendar: () => void;
    heatmapEnabled: boolean;
    onToggleHeatmap: () => void;
    onOpenFeedback: () => void;
    // Opens the "use RedCheck from your AI" guide from Connected apps.
    onOpenConnectAi?: () => void;
    // Developer dashboard row, only rendered for admins (see UserResponse.isAdmin).
    isAdmin?: boolean;
    onOpenDeveloperDashboard?: () => void;
}

// --- Translation dictionary for SettingsModal ---
const translations = {
    es: {
        title: "Ajustes",
        close: "Cerrar",
        account: "Cuenta",
        alias: "Alias",
        aliasDesc: "Cómo te saluda el panel. Cámbialo cuando quieras.",
        aliasDemoDesc: "En la cuenta demo no se puede cambiar el alias.",
        appearance: "Apariencia",
        interface: "Interfaz",
        interfaceDesc: "Elige entre la interfaz nueva y la de siempre",
        interfaceNew: "Nueva",
        darkMode: "Modo Oscuro",
        themeDesc: "Ajustar el tema visual",
        ttTheme: "Cambiar tema",
        language: "Idioma",
        langDesc: "Cambiar el idioma de la aplicación",
        ttLanguage: "Cambiar idioma",
        checkboxStyle: "Estilo de check",
        checkboxStyleDesc: "Elige cómo se ve la casilla para completar tareas",
        checkboxLegacy: "Clásico",
        checkboxSoft: "Suave",
        checkboxCircle: "Círculo",
        checkboxIcon: "Icono de check",
        checkboxIconDesc: "Elige qué aparece dentro al completar una tarea",
        iconCheck: "Check",
        iconStar: "Estrella",
        iconHeart: "Corazón",
        iconFlame: "Llama",
        iconPartyPopper: "Fiesta",
        iconSkull: "Sorpresa",
        notifications: "Notificaciones y comportamiento",
        reminders: "Recordatorios de tareas",
        remindersDesc: "Avisa cuando una tarea esté por vencer (solo con la app abierta)",
        ttReminders: "Activar/desactivar recordatorios",
        taskFeedback: "Vibración",
        taskFeedbackDesc: "Una vibración sutil al completar una tarea (solo móvil)",
        ttTaskFeedback: "Activar/desactivar vibración",
        testHaptic: "Probar vibración",
        testHapticAccepted: "Vibración enviada. Si no la notas, tu móvil puede no permitirla desde el navegador.",
        testHapticRejected: "Este navegador no permite la vibración.",
        accessibility: "Accesibilidad",
        colorblindFilter: "Filtro para daltonismo",
        colorblindFilterDesc: "Ajusta los colores de la app para distinguirlos mejor",
        cbNone: "Ninguno",
        cbProtanopia: "Protanopia",
        cbDeuteranopia: "Deuteranopia",
        cbTritanopia: "Tritanopia",
        fontSize: "Tamaño de letra",
        fontSmall: "Pequeña",
        fontSmallMedium: "Pequeña-normal",
        fontMedium: "Normal",
        fontMediumLarge: "Normal-grande",
        fontLarge: "Grande",
        showTasksInCalendar: "Tareas en el calendario",
        showTasksInCalendarDesc: "Muestra tus tareas dentro de la vista de calendario",
        ttShowTasksInCalendar: "Activar/desactivar tareas en el calendario",
        heatmapColoring: "Coloreado por progreso",
        heatmapColoringDesc: "Colorea los días del calendario según tus tareas completadas",
        ttHeatmapColoring: "Activar/desactivar coloreado por progreso",
        support: "Soporte",
        sendFeedback: "¿Tienes feedback?",
        sendFeedbackDesc: "Cuéntanos fallos, ideas o lo que sea",
        developerDashboard: "Panel de desarrollador",
        developerDashboardDesc: "Feedback recibido y uso de SmartCheck AI",
        dangerZone: "Zona de peligro",
        changePassword: "Cambiar contraseña",
        setPassword: "Crear contraseña",
        changePasswordDesc: "Actualiza la contraseña de tu cuenta",
        setPasswordDesc: "Tu cuenta usa Google. Crea una contraseña para entrar también con tu email.",
        changePasswordDemoDesc: "En la cuenta demo no se puede cambiar la contraseña.",
        demoWarning: "En la cuenta demo no se puede borrar la cuenta.",
        btnDeleteDemo: "Borrar cuenta (Deshabilitado)",
        deleteWarning: "Esta acción es irreversible. Se borrarán todos tus datos y tareas.",
        btnDelete: "Borrar cuenta"
    },
    en: {
        title: "Settings",
        close: "Close",
        account: "Account",
        alias: "Alias",
        aliasDesc: "How the dashboard greets you. Change it any time.",
        aliasDemoDesc: "The demo account's alias can't be changed.",
        appearance: "Appearance",
        interface: "Interface",
        interfaceDesc: "Choose between the new interface and the usual one",
        interfaceNew: "New",
        darkMode: "Dark Mode",
        themeDesc: "Adjust visual theme",
        ttTheme: "Toggle theme",
        language: "Language",
        langDesc: "Change application language",
        ttLanguage: "Change language",
        checkboxStyle: "Checkbox style",
        checkboxStyleDesc: "Choose how the task-completion checkbox looks",
        checkboxLegacy: "Classic",
        checkboxSoft: "Soft",
        checkboxCircle: "Circle",
        checkboxIcon: "Check icon",
        checkboxIconDesc: "Choose what shows up when you complete a task",
        iconCheck: "Check",
        iconStar: "Star",
        iconHeart: "Heart",
        iconFlame: "Flame",
        iconPartyPopper: "Party",
        iconSkull: "Surprise",
        notifications: "Notifications & behavior",
        reminders: "Task reminders",
        remindersDesc: "Get notified when a task is about to be due (app must be open)",
        ttReminders: "Turn reminders on/off",
        taskFeedback: "Haptic feedback",
        taskFeedbackDesc: "A gentle vibration when you complete a task (mobile only)",
        ttTaskFeedback: "Turn haptic feedback on/off",
        testHaptic: "Test vibration",
        testHapticAccepted: "Vibration sent. If you didn't feel it, your phone may not allow it from the browser.",
        testHapticRejected: "This browser doesn't support vibration.",
        accessibility: "Accessibility",
        colorblindFilter: "Colorblind filter",
        colorblindFilterDesc: "Adjusts the app's colors to make them easier to tell apart",
        cbNone: "None",
        cbProtanopia: "Protanopia",
        cbDeuteranopia: "Deuteranopia",
        cbTritanopia: "Tritanopia",
        fontSize: "Font size",
        fontSmall: "Small",
        fontSmallMedium: "Small-medium",
        fontMedium: "Normal",
        fontMediumLarge: "Medium-large",
        fontLarge: "Large",
        showTasksInCalendar: "Tasks in calendar",
        showTasksInCalendarDesc: "Show your tasks inside the calendar view",
        ttShowTasksInCalendar: "Turn tasks in calendar on/off",
        heatmapColoring: "Progress coloring",
        heatmapColoringDesc: "Colors calendar days based on your completed tasks",
        ttHeatmapColoring: "Turn progress coloring on/off",
        support: "Support",
        sendFeedback: "Got feedback?",
        sendFeedbackDesc: "Tell us about bugs, ideas, anything",
        developerDashboard: "Developer dashboard",
        developerDashboardDesc: "Incoming feedback and SmartCheck AI usage",
        dangerZone: "Danger Zone",
        changePassword: "Change password",
        setPassword: "Set a password",
        changePasswordDesc: "Update your account's password",
        setPasswordDesc: "Your account uses Google. Set a password to also sign in with your email.",
        changePasswordDemoDesc: "The demo account's password can't be changed.",
        demoWarning: "The demo account can't be deleted.",
        btnDeleteDemo: "Delete account (Disabled)",
        deleteWarning: "This action is irreversible. All your data and tasks will be deleted.",
        btnDelete: "Delete account"
    }
};

const COLORBLIND_OPTIONS: { value: ColorblindMode; labelKey: "cbNone" | "cbProtanopia" | "cbDeuteranopia" | "cbTritanopia" }[] = [
    { value: "none", labelKey: "cbNone" },
    { value: "protanopia", labelKey: "cbProtanopia" },
    { value: "deuteranopia", labelKey: "cbDeuteranopia" },
    { value: "tritanopia", labelKey: "cbTritanopia" },
];

const CHECKBOX_STYLE_OPTIONS: { value: CheckboxStyle; labelKey: "checkboxLegacy" | "checkboxSoft" | "checkboxCircle" }[] = [
    { value: "legacy", labelKey: "checkboxLegacy" },
    { value: "soft", labelKey: "checkboxSoft" },
    { value: "circle", labelKey: "checkboxCircle" },
];

// "skull" is the deliberate easter egg — labeled "Sorpresa"/"Surprise"
// rather than naming it outright, so browsing the grid is a small reveal
// rather than a spoiler (the preview swatch still shows it plainly, this
// is a wink, not a real secret).
const CHECKBOX_ICON_OPTIONS: { value: CheckboxIcon; labelKey: "iconCheck" | "iconStar" | "iconHeart" | "iconFlame" | "iconPartyPopper" | "iconSkull" }[] = [
    { value: "check", labelKey: "iconCheck" },
    { value: "star", labelKey: "iconStar" },
    { value: "heart", labelKey: "iconHeart" },
    { value: "flame", labelKey: "iconFlame" },
    { value: "party-popper", labelKey: "iconPartyPopper" },
    { value: "skull", labelKey: "iconSkull" },
];

// Shared by both chip groups below — same "chip button" language
// FeedbackModal's category picker already established, reused here rather
// than introducing a different selection control.
const chipClass = (selected: boolean) =>
    `px-3 py-2 rounded-xl border text-sm font-medium text-center transition-all active:scale-95 ${
        selected
            ? "bg-red-50 dark:bg-red-900/30 border-red-300 dark:border-red-800 text-red-700 dark:text-red-400"
            : "bg-gray-50 dark:bg-gray-800/60 border-transparent text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
    }`;

export const SettingsModal = ({ isOpen, onClose, handleDeleteAccount, userEmail, alias, onOpenEditAlias, hasPassword, onOpenChangePassword, remindersEnabled, onToggleReminders, taskFeedbackEnabled, onToggleTaskFeedback, showTasksInCalendar, onToggleShowTasksInCalendar, heatmapEnabled, onToggleHeatmap, onOpenFeedback, onOpenConnectAi, isAdmin = false, onOpenDeveloperDashboard }: SettingsModalProps) => {
    const { theme, toggleTheme } = useTheme();
    const { language, toggleLanguage } = useLanguage(); // We extract the language and the toggle function
    const { colorblindMode, setColorblindMode, fontSize, setFontSize } = useAccessibility();
    const { checkboxStyle, setCheckboxStyle, checkboxIcon, setCheckboxIcon } = useCheckboxStyle();
    const { uiStyle, setUiStyle } = useUiPreferences();
    const t = translations[language as keyof typeof translations];

    // Shared demo-account check — gates both the password row and the
    // delete-account row below, since neither is available for either
    // seeded demo identity (see redcheck-backend's DemoAccountUtils).
    const isDemoAccount = userEmail === 'demo-es@redcheck.com' || userEmail === 'demo-en@redcheck.com';

    // Diagnostic for "it's not vibrating" reports: a long, deliberate,
    // directly-clicked vibration plus the browser's own accepted/rejected
    // verdict (navigator.vibrate's return value) — separates "the browser
    // refused the request" from "it ran but the pulse was too short/the
    // device's motor didn't respond," which look identical from the app's
    // side but need different fixes (one is a bug here, the other isn't).
    const handleTestVibration = () => {
        const accepted = triggerHapticFeedback(200);
        if (accepted) {
            toast.success(t.testHapticAccepted, { duration: 6000 });
        } else {
            toast.error(t.testHapticRejected, { duration: 6000 });
        }
    };

    const { sheetRef, handlers: swipeHandlers } = useSwipeToDismiss(onClose);

    // ModalOverlay renders into document.body so it covers the entire window (including the Sidebar)
    return (
        <ModalOverlay isOpen={isOpen} onClose={onClose}>
            {(isVisible) => (
            <div ref={sheetRef} className={`bg-white dark:bg-gray-900 rounded-t-2xl sm:rounded-2xl shadow-xl w-full max-w-md flex flex-col overflow-hidden border border-transparent dark:border-gray-800 pb-[env(safe-area-inset-bottom)] sm:pb-0 transition-all duration-200 ${isVisible ? "opacity-100 translate-y-0 sm:scale-100" : "opacity-0 translate-y-full sm:translate-y-0 sm:scale-95"}`}>

                {/* Drag handle — mobile only. Dragging it down dismisses the
                    sheet (useSwipeToDismiss); it also just visually invites
                    the gesture, the way native bottom sheets do. */}
                <div {...swipeHandlers} className="sm:hidden flex justify-center pt-2.5 pb-1.5 shrink-0 touch-none" aria-hidden="true">
                    <span className="w-9 h-1.5 rounded-full bg-gray-300 dark:bg-gray-700" />
                </div>

                {/* Header */}
                <div className="flex justify-between items-center p-5 border-b border-gray-100 dark:border-gray-800 transition-colors">
                    <h2 className="text-xl font-bold text-gray-800 dark:text-gray-100">{t.title}</h2>
                    {/* Mobile dismisses by dragging the handle above instead
                        — this X is desktop-only there. */}
                    <button onClick={onClose} aria-label={t.close} title={t.close} className="hidden sm:block text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition rounded-lg p-1 hover:bg-gray-100 dark:hover:bg-gray-800">
                        <X size={20} />
                    </button>
                </div>

                {/* Content */}
                <div className="p-5 flex flex-col gap-6 max-h-[60vh] overflow-y-auto">

                    {/* Section 0: Account — currently just the alias, the
                        name the dashboard greeting uses instead of the raw
                        username. Deliberately its own section rather than
                        folded into Appearance/Danger Zone: it's an identity
                        setting, not a visual preference or a destructive
                        one. Disabled for either seeded demo account, same
                        pattern as the password row below (see
                        redcheck-backend's DemoAccountUtils — the backend
                        rejects this regardless of what the frontend sends). */}
                    <div className="flex flex-col gap-3">
                        <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{t.account}</h3>

                        <button
                            type="button"
                            onClick={onOpenEditAlias}
                            disabled={isDemoAccount}
                            className={`flex justify-between items-center p-3 rounded-xl border text-left transition-colors ${
                                isDemoAccount
                                    ? "border-gray-100 dark:border-gray-800 bg-gray-100 dark:bg-gray-800 cursor-not-allowed"
                                    : "border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50 hover:bg-gray-100 dark:hover:bg-gray-800"
                            }`}
                        >
                            <div className="flex items-center gap-3">
                                <div className={`shrink-0 w-9 h-9 rounded-lg flex items-center justify-center bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 ${isDemoAccount ? "text-gray-400 dark:text-gray-600" : "text-gray-500 dark:text-gray-400"}`}>
                                    <UserRound size={16} />
                                </div>
                                <div>
                                    <p className={`text-sm font-medium ${isDemoAccount ? "text-gray-500 dark:text-gray-500" : "text-gray-700 dark:text-gray-200"}`}>{t.alias}: {alias}</p>
                                    <p className="text-xs text-gray-500 dark:text-gray-500 mt-0.5">{isDemoAccount ? t.aliasDemoDesc : t.aliasDesc}</p>
                                </div>
                            </div>
                            {!isDemoAccount && <ChevronRight size={16} className="text-gray-400 dark:text-gray-500 shrink-0" />}
                        </button>
                    </div>

                    {/* Section 1: Appearance — purely visual settings.
                        Notification/behavior toggles used to live in here
                        too (grouped by "when this was added" rather than
                        what it actually is); split into their own section
                        below per user request, since "reminders"/"haptic
                        feedback"/"tasks in calendar" aren't appearance. */}
                    <div className="flex flex-col gap-3">
                        <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{t.appearance}</h3>

                        {/* Language selector (New) */}
                        <div className="flex justify-between items-center p-3 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50 transition-colors">
                            <div>
                                <p className="text-sm font-medium text-gray-700 dark:text-gray-200">
                                    {t.language}
                                </p>
                                <p className="text-xs text-gray-500 dark:text-gray-500 mt-0.5">
                                    {t.langDesc}
                                </p>
                            </div>
                            <button 
                                onClick={toggleLanguage}
                                className="p-2 w-[38px] h-[38px] flex items-center justify-center rounded-lg transition-all duration-200 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-lg hover:bg-gray-50 dark:hover:bg-gray-600 shadow-sm"
                                title={t.ttLanguage}
                            >
                                {/* Show the flag for the current language */}
                                {language === 'es' ? '🇪🇸' : '🇬🇧'}
                            </button>
                        </div>

                        {/* In both interfaces, so there is always a way back. */}
                        {canChooseUi(isAdmin) && (
                            <div className="flex flex-col gap-2 p-3 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50 transition-colors">
                                <div>
                                    <p className="text-sm font-medium text-gray-700 dark:text-gray-200">{t.interface}</p>
                                    <p className="text-xs text-gray-500 dark:text-gray-500 mt-0.5">{t.interfaceDesc}</p>
                                </div>
                                <div className="grid grid-cols-2 gap-2 mt-1" role="group" aria-label={t.interface}>
                                    <button type="button" onClick={() => setUiStyle("NEW")} aria-pressed={uiStyle === "NEW"} className={chipClass(uiStyle === "NEW")}>
                                        {t.interfaceNew}
                                    </button>
                                    <button type="button" onClick={() => setUiStyle("LEGACY")} aria-pressed={uiStyle === "LEGACY"} className={chipClass(uiStyle === "LEGACY")}>
                                        Legacy
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Dark mode toggle (Original) */}
                        <div className="flex justify-between items-center p-3 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50 transition-colors">
                            <div>
                                <p className="text-sm font-medium text-gray-700 dark:text-gray-200">
                                    {t.darkMode}
                                </p>
                                <p className="text-xs text-gray-500 dark:text-gray-500 mt-0.5">
                                    {t.themeDesc}
                                </p>
                            </div>
                            <button 
                                onClick={toggleTheme}
                                className="p-2 w-[38px] h-[38px] flex items-center justify-center rounded-lg transition-all duration-200 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-600 shadow-sm"
                                title={t.ttTheme}
                            >
                                {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
                            </button>
                        </div>

                        {/* Checkbox style (New) — purely cosmetic, defaults
                            to "legacy" (the sharp square every task
                            checkbox actually had before selection-mode work
                            introduced a rounded one), so a returning user
                            sees no change unless they opt into one of the
                            alternatives. Applies to every checkbox-shaped
                            control in the app (task completion, task
                            multi-select, subject multi-select) — they all
                            share one shape on purpose, so a square-style
                            user never sees a clashing round one mid-flow
                            (2026-09-10, fixed after exactly that report).
                            Each swatch previews the currently-chosen icon
                            too, so the two pickers read as one combined
                            preview rather than two disconnected ones. */}
                        <div className="flex flex-col gap-2 p-3 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50 transition-colors">
                            <div>
                                <p className="text-sm font-medium text-gray-700 dark:text-gray-200">{t.checkboxStyle}</p>
                                <p className="text-xs text-gray-500 dark:text-gray-500 mt-0.5">{t.checkboxStyleDesc}</p>
                            </div>
                            <div className="grid grid-cols-3 gap-2 mt-1">
                                {CHECKBOX_STYLE_OPTIONS.map(({ value, labelKey }) => {
                                    const PreviewIcon = CHECKBOX_ICON_COMPONENTS[checkboxIcon];
                                    return (
                                        <button
                                            key={value}
                                            type="button"
                                            onClick={() => setCheckboxStyle(value)}
                                            aria-pressed={checkboxStyle === value}
                                            className={`flex flex-col items-center gap-2 py-3 rounded-xl border text-xs font-medium transition-all active:scale-95 ${
                                                checkboxStyle === value
                                                    ? "bg-red-50 dark:bg-red-900/30 border-red-300 dark:border-red-800 text-red-700 dark:text-red-400"
                                                    : "bg-white dark:bg-gray-800 border-transparent text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                                            }`}
                                        >
                                            <span className={`w-6 h-6 border-2 border-red-500 bg-red-500 flex items-center justify-center ${checkboxShapeClass(value)}`}>
                                                <PreviewIcon size={12} color="white" />
                                            </span>
                                            {t[labelKey]}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Check icon (New) — the glyph shown inside a
                            checked completion checkbox, independent of the
                            shape above. Defaults to "check" (unchanged
                            look). "skull" is a deliberate easter egg,
                            labeled "Sorpresa"/"Surprise" rather than named
                            outright. Selection-mode checkboxes always keep
                            the plain Check regardless of this — that glyph
                            means "selected", not "completed", so it isn't
                            part of this personalization. */}
                        <div className="flex flex-col gap-2 p-3 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50 transition-colors">
                            <div>
                                <p className="text-sm font-medium text-gray-700 dark:text-gray-200">{t.checkboxIcon}</p>
                                <p className="text-xs text-gray-500 dark:text-gray-500 mt-0.5">{t.checkboxIconDesc}</p>
                            </div>
                            <div className="grid grid-cols-3 gap-2 mt-1">
                                {CHECKBOX_ICON_OPTIONS.map(({ value, labelKey }) => {
                                    const OptionIcon = CHECKBOX_ICON_COMPONENTS[value];
                                    return (
                                        <button
                                            key={value}
                                            type="button"
                                            onClick={() => setCheckboxIcon(value)}
                                            aria-pressed={checkboxIcon === value}
                                            className={`flex flex-col items-center gap-2 py-3 rounded-xl border text-xs font-medium transition-all active:scale-95 ${
                                                checkboxIcon === value
                                                    ? "bg-red-50 dark:bg-red-900/30 border-red-300 dark:border-red-800 text-red-700 dark:text-red-400"
                                                    : "bg-white dark:bg-gray-800 border-transparent text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                                            }`}
                                        >
                                            <span className={`w-6 h-6 border-2 border-red-500 bg-red-500 flex items-center justify-center ${checkboxShapeClass(checkboxStyle)}`}>
                                                <OptionIcon size={12} color="white" />
                                            </span>
                                            {t[labelKey]}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* Section 2: Notifications & behavior — reminders,
                        haptic feedback, and calendar task visibility all
                        change what the app *does*, not how it looks, so
                        they get their own section rather than sitting under
                        "Appearance". */}
                    <div className="flex flex-col gap-3 pt-4 border-t border-gray-100 dark:border-gray-800 transition-colors">
                        <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{t.notifications}</h3>

                        {/* Task reminders toggle — client-side only, no
                            backend push involved (see CLAUDE.md). */}
                        <div className="flex justify-between items-center p-3 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50 transition-colors">
                            <div>
                                <p className="text-sm font-medium text-gray-700 dark:text-gray-200">
                                    {t.reminders}
                                </p>
                                <p className="text-xs text-gray-500 dark:text-gray-500 mt-0.5">
                                    {t.remindersDesc}
                                </p>
                            </div>
                            <ToggleSwitch enabled={remindersEnabled} onToggle={onToggleReminders} title={t.ttReminders} />
                        </div>

                        {/* Haptic feedback on task completion — opt-out,
                            defaults on. See src/utils/feedback.ts. */}
                        <div className="flex justify-between items-center p-3 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50 transition-colors">
                            <div>
                                <p className="text-sm font-medium text-gray-700 dark:text-gray-200">
                                    {t.taskFeedback}
                                </p>
                                <p className="text-xs text-gray-500 dark:text-gray-500 mt-0.5">
                                    {t.taskFeedbackDesc}
                                </p>
                                <button
                                    type="button"
                                    onClick={handleTestVibration}
                                    className="text-xs font-semibold text-red-600 dark:text-red-400 hover:underline mt-1"
                                >
                                    {t.testHaptic}
                                </button>
                            </div>
                            <ToggleSwitch enabled={taskFeedbackEnabled} onToggle={onToggleTaskFeedback} title={t.ttTaskFeedback} />
                        </div>

                        {/* Show/hide task chips inside the calendar view —
                            opt-out, defaults on. Doesn't touch the calendar's
                            own navigation or the heatmap coloring toggle
                            (getSquareColor, a separate feature), only
                            whether task content itself renders — a day with
                            hidden tasks still supports creating/rescheduling
                            one via the calendar's own "+" affordances. */}
                        <div className="flex justify-between items-center p-3 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50 transition-colors">
                            <div>
                                <p className="text-sm font-medium text-gray-700 dark:text-gray-200">
                                    {t.showTasksInCalendar}
                                </p>
                                <p className="text-xs text-gray-500 dark:text-gray-500 mt-0.5">
                                    {t.showTasksInCalendarDesc}
                                </p>
                            </div>
                            <ToggleSwitch enabled={showTasksInCalendar} onToggle={onToggleShowTasksInCalendar} title={t.ttShowTasksInCalendar} />
                        </div>

                        {/* Month/Week day-cell completion-ratio coloring —
                            opt-out, defaults on. Used to be a Palette icon
                            button in AgendaView's own header; moved here
                            (2026-09-10, per user request) to sit next to the
                            other calendar-display toggle above instead of a
                            separate control living inside the calendar
                            itself. Independent of showTasksInCalendar —
                            see AgendaView's getSquareColor. */}
                        <div className="flex justify-between items-center p-3 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50 transition-colors">
                            <div>
                                <p className="text-sm font-medium text-gray-700 dark:text-gray-200">
                                    {t.heatmapColoring}
                                </p>
                                <p className="text-xs text-gray-500 dark:text-gray-500 mt-0.5">
                                    {t.heatmapColoringDesc}
                                </p>
                            </div>
                            <ToggleSwitch enabled={heatmapEnabled} onToggle={onToggleHeatmap} title={t.ttHeatmapColoring} />
                        </div>
                    </div>

                    {/* Section 3: Accessibility — colorblind filter defaults
                        to "none" and font size to "medium" (no override at
                        all, see AccessibilityContext.tsx/index.css), so a
                        fresh install looks and reads exactly as before this
                        section existed. */}
                    <div className="flex flex-col gap-3 pt-4 border-t border-gray-100 dark:border-gray-800 transition-colors">
                        <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{t.accessibility}</h3>

                        <div className="flex flex-col gap-2">
                            <div>
                                <p className="text-sm font-medium text-gray-700 dark:text-gray-200">{t.colorblindFilter}</p>
                                <p className="text-xs text-gray-500 dark:text-gray-500 mt-0.5">{t.colorblindFilterDesc}</p>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                {COLORBLIND_OPTIONS.map(({ value, labelKey }) => (
                                    <button
                                        key={value}
                                        type="button"
                                        onClick={() => setColorblindMode(value)}
                                        aria-pressed={colorblindMode === value}
                                        className={chipClass(colorblindMode === value)}
                                    >
                                        {t[labelKey]}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="flex flex-col gap-2">
                            <p className="text-sm font-medium text-gray-700 dark:text-gray-200">{t.fontSize}</p>
                            <FontSizeSlider
                                value={fontSize}
                                onChange={setFontSize}
                                ariaLabel={t.fontSize}
                                valueLabels={{
                                    small: t.fontSmall,
                                    "small-medium": t.fontSmallMedium,
                                    medium: t.fontMedium,
                                    "medium-large": t.fontMediumLarge,
                                    large: t.fontLarge,
                                }}
                            />
                        </div>
                    </div>

                    {/* Section 3b: Connected apps — agents (Claude,
                        ChatGPT...) connected through redcheck-mcp, each
                        revocable. Self-contained: loads its own data when
                        this modal opens. */}
                    <ConnectedAppsSection onShowGuide={onOpenConnectAi} />

                    {/* Section 4: Support — a single discreet row, not a
                        prominent CTA, opening FeedbackModal (DashboardPage
                        closes this modal and opens that one, rather than
                        stacking two ModalOverlays). */}
                    <div className="flex flex-col gap-3 pt-4 border-t border-gray-100 dark:border-gray-800 transition-colors">
                        <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{t.support}</h3>
                        <button
                            type="button"
                            onClick={onOpenFeedback}
                            className="flex justify-between items-center p-3 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors text-left"
                        >
                            <div className="flex items-center gap-3">
                                <div className="shrink-0 w-9 h-9 rounded-lg flex items-center justify-center bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-red-500 dark:text-red-400">
                                    <MessageSquarePlus size={16} />
                                </div>
                                <div>
                                    <p className="text-sm font-medium text-gray-700 dark:text-gray-200">{t.sendFeedback}</p>
                                    <p className="text-xs text-gray-500 dark:text-gray-500 mt-0.5">{t.sendFeedbackDesc}</p>
                                </div>
                            </div>
                            <ChevronRight size={16} className="text-gray-400 dark:text-gray-500 shrink-0" />
                        </button>
                        {isAdmin && onOpenDeveloperDashboard && (
                            <button
                                type="button"
                                onClick={onOpenDeveloperDashboard}
                                className="flex justify-between items-center p-3 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors text-left"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="shrink-0 w-9 h-9 rounded-lg flex items-center justify-center bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300">
                                        <Gauge size={16} />
                                    </div>
                                    <div>
                                        <p className="text-sm font-medium text-gray-700 dark:text-gray-200">{t.developerDashboard}</p>
                                        <p className="text-xs text-gray-500 dark:text-gray-500 mt-0.5">{t.developerDashboardDesc}</p>
                                    </div>
                                </div>
                                <ChevronRight size={16} className="text-gray-400 dark:text-gray-500 shrink-0" />
                            </button>
                        )}
                    </div>

                    {/* Section 5: Danger Zone. The password row lives here
                        per product decision (it's account security, same
                        shelf as account deletion) but is deliberately styled
                        like Support's neutral row above rather than the red
                        delete button — changing/setting a password isn't a
                        destructive action, so it shouldn't read as one. */}
                    <div className="flex flex-col gap-3 pt-4 border-t border-gray-100 dark:border-gray-800 transition-colors">
                        <h3 className="text-sm font-semibold text-red-500 dark:text-red-400 uppercase tracking-wider">{t.dangerZone}</h3>

                        <button
                            type="button"
                            onClick={onOpenChangePassword}
                            disabled={isDemoAccount}
                            className={`flex justify-between items-center p-3 rounded-xl border text-left transition-colors ${
                                isDemoAccount
                                    ? "border-gray-100 dark:border-gray-800 bg-gray-100 dark:bg-gray-800 cursor-not-allowed"
                                    : "border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50 hover:bg-gray-100 dark:hover:bg-gray-800"
                            }`}
                        >
                            <div className="flex items-center gap-3">
                                <div className={`shrink-0 w-9 h-9 rounded-lg flex items-center justify-center bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 ${isDemoAccount ? "text-gray-400 dark:text-gray-600" : "text-gray-500 dark:text-gray-400"}`}>
                                    <KeyRound size={16} />
                                </div>
                                <div>
                                    <p className={`text-sm font-medium ${isDemoAccount ? "text-gray-500 dark:text-gray-500" : "text-gray-700 dark:text-gray-200"}`}>{hasPassword ? t.changePassword : t.setPassword}</p>
                                    <p className="text-xs text-gray-500 dark:text-gray-500 mt-0.5">{isDemoAccount ? t.changePasswordDemoDesc : (hasPassword ? t.changePasswordDesc : t.setPasswordDesc)}</p>
                                </div>
                            </div>
                            {!isDemoAccount && <ChevronRight size={16} className="text-gray-400 dark:text-gray-500 shrink-0" />}
                        </button>

                        {isDemoAccount ? (
                            <>
                                <p className="text-xs text-gray-500 dark:text-gray-400">
                                    {t.demoWarning}
                                </p>
                                <button 
                                    disabled
                                    className="flex justify-center items-center gap-2 w-full p-3 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-500 cursor-not-allowed font-medium text-sm transition-colors"
                                >
                                    <Trash2 size={16} />
                                    {t.btnDeleteDemo}
                                </button>
                            </>
                        ) : (
                            <>
                                <p className="text-xs text-gray-500 dark:text-gray-400">{t.deleteWarning}</p>
                                <button 
                                    onClick={handleDeleteAccount}
                                    className="flex justify-center items-center gap-2 w-full p-3 rounded-xl bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50 hover:text-red-700 dark:hover:text-red-300 transition font-medium text-sm"
                                >
                                    <Trash2 size={16} />
                                    {t.btnDelete}
                                </button>
                            </>
                        )}
                    </div>

                </div>
            </div>
            )}
        </ModalOverlay>
    );
};