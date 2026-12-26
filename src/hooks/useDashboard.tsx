import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { Plus, Focus, LayoutGrid, Eye, Sparkles, Trash2, Settings, Moon, Sun, Languages, HelpCircle, MessageSquarePlus, Repeat, ChevronLeft, CalendarDays, RotateCcw, Plug } from "lucide-react";
import { getHistoryBounds } from "../api/historyApi";
import { decideSwipe, nextDay, previousDay, resolveDayParam, todayIso } from "../utils/dayHistory";
import type { CommandAction } from "../components/CommandPalette";
import { archiveSubject, deleteSubject, getSubjectsWithTasks, postSubject, restoreSubject, updateSubject } from "../api/subjectApi";
import { addNewTask, deleteTask, restoreTask, toggleTask, updateTask } from "../api/taskApi";
import { sortTasksByPriority } from "../utils/priorityColors";
import type { AppNotification, DayHistoryBounds, SmartCheckAiData, SubjectWithTasks, TaskPriority, TaskRequest } from "../types";
import { useNavigate, useSearchParams } from "react-router-dom";
import { deleteUser, getUsername } from "../api/userApi";
import { getUnreadFeedbackReplies } from "../api/notificationApi";
import { addRecurringTask } from "../api/recurringTaskApi";
import { DEFAULT_RECURRENCE_STATE, isRecurrenceStateValid, resolveFrequency, type RecurrenceState } from "../utils/recurrenceUtils";
import { dailyAnalysis, getTodaysAnalysis, pollForAnalysis } from "../api/smartCheckApi";
import { parsePlan } from "../utils/dailyPlan";
import { triggerHapticFeedback } from "../utils/feedback";
import { getSubjectColor } from "../utils/subjectColors";
import { useLanguage } from "../context/LanguageContext"; // <-- We import the context
import { useConfirm } from "../context/ConfirmContext";
import { useTheme } from "../context/ThemeContext";
import { useUiPreferences } from "../context/UiPreferencesContext";
import { toast } from "react-hot-toast";

// Soonest deadline first — mirrors sortTasksByPriority's shape (copy, stable
// for equal keys) but lives here rather than in priorityColors.ts since it
// has nothing to do with priority. Tasks with no deadline sort last: no
// deadline means nothing to be "soon" about, so they'd otherwise land
// wherever a null Date happens to fall instead of predictably at the end.
const sortTasksByDeadline = <T extends { deadline: string | null }>(tasks: T[]): T[] =>
    [...tasks].sort((a, b) => {
        if (a.deadline === null && b.deadline === null) return 0;
        if (a.deadline === null) return 1;
        if (b.deadline === null) return -1;
        return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
    });

// --- Translation dictionary for the Dashboard ---
const translations = {
    es: {
        alertAiAnalyzing: "🧠 SmartCheck está analizando tus tareas...",
        alertAiReady: "¡Tu plan de hoy ya está listo!",
        alertAiTimeout: "SmartCheck tardó demasiado en responder. Inténtalo de nuevo.",
        alertAiError: "Error al obtener el análisis.",
        alertAiNoTasks: "Añade alguna tarea pendiente antes de pedir un plan.",
        alertRecurringCreated: "Tarea recurrente creada. Aparecerá según su periodicidad a partir de mañana.",
        errCreateTask: "Error al crear la tarea",
        errCustomDaysRequired: "Selecciona al menos un día de la semana",
        errGeneric: "Error",
        errTrash: "No se pudo enviar la asignatura a la papelera.",
        errArchive: "No se pudo cambiar el estado de la asignatura.",
        confirmDeleteAccountTitle: "¿Borrar cuenta?",
        confirmDeleteAccount: "¿Estás seguro de que quieres borrar tu cuenta permanentemente? Esta acción no se puede deshacer.",
        errDeleteAccount: "Hubo un problema al intentar borrar la cuenta. Inténtalo de nuevo.",
        errLoadData: "Error al cargar los datos",
        errCreateSubject: "No se pudo crear la asignatura. Inténtalo de nuevo.",
        greetingMorning: "Buenos días,",
        greetingAfternoon: "Buenas tardes,",
        greetingNight: "Buenas noches,",
        noPendingTasks: "¡No tienes tareas pendientes hoy!",
        hideAgendaTitle: "Ocultar agenda (Modo Foco)",
        showAgendaTitle: "Mostrar agenda",
        focusMode: "Modo Foco",
        viewCalendar: "Ver Calendario",
        addNewSubject: "Añadir nueva asignatura",
        newSubjectTitle: "Nueva asignatura",
        newSubjectDesc: "Añade una nueva materia para organizar tus tareas.",
        formName: "Nombre",
        formDesc: "Descripción",
        formOptional: "(opcional)",
        btnCancel: "Cancelar",
        btnSaveSubject: "Guardar asignatura",
        perfTitle: "Tu rendimiento",
        perfSubtitle: "Historial de constancia",
        notes: "Notas",
        focusActiveTitle: "Modo Foco Activo",
        focusActiveDesc: "El calendario está oculto. Céntrate en las tareas de hoy para mantener tu racha.",
        dismissFocusTip: "Cerrar aviso",
        loadingSpace: "Cargando tu espacio...",
        openMenu: "Abrir menú",
        tabAgenda: "Agenda",
        tabTasks: "Tareas",
        tabPerformance: "Progreso",
        viewLastPlan: "Ver plan de hoy",
        searchPlaceholder: "Buscar tareas o asignaturas...",
        searchNoResults: "No hay tareas ni asignaturas que coincidan con",
        searchClear: "Borrar búsqueda",
        remindersUnsupported: "Tu navegador no admite notificaciones.",
        remindersDenied: "Debes permitir las notificaciones en el navegador para activar los recordatorios.",
        remindersEnabledToast: "Recordatorios activados. Te avisaremos cuando una tarea esté por vencer.",
        reminderDueIn: "vence en",
        reminderMinutes: "min",
        welcomeTitle: "¡Bienvenido a RedCheck!",
        welcomeDesc: "Organiza tus tareas por asignaturas. Crea la primera y SmartCheck AI te ayudará a priorizar.",
        selectTasks: "Seleccionar",
        sortByDeadline: "Fecha límite",
        ttSortByDeadline: "Ordenar tareas por fecha límite",
        sortByPriority: "Prioridad",
        ttSortByPriority: "Ordenar tareas por prioridad",
        archivedTrigger: "archivada",
        archivedTriggerPlural: "archivadas",
        cancelSelection: "Cancelar",
        tasksSelectedOne: "1 tarea seleccionada",
        tasksSelectedMany: "tareas seleccionadas",
        bulkComplete: "Completar",
        bulkEdit: "Editar",
        bulkDelete: "Eliminar",
        confirmBulkDeleteTitle: "¿Borrar tareas seleccionadas?",
        confirmBulkDelete: "¿Seguro que quieres eliminar las tareas seleccionadas?",
        bulkCompletedToast: "Tareas completadas.",
        bulkDeletedToast: "Tareas eliminadas.",
        taskDeletedToast: "Tarea eliminada.",
        subjectDeletedToast: "Asignatura eliminada.",
        subjectsSelectedOne: "1 asignatura seleccionada",
        subjectsSelectedMany: "asignaturas seleccionadas",
        bulkArchive: "Archivar",
        confirmBulkDeleteSubjectsTitle: "¿Borrar asignaturas seleccionadas?",
        confirmBulkDeleteSubjects: "¿Seguro que quieres eliminar las asignaturas seleccionadas? Sus tareas también se eliminarán.",
        bulkArchivedSubjectsToast: "Asignaturas archivadas.",
        bulkDeletedSubjectsToast: "Asignaturas eliminadas.",
        undoBtn: "Deshacer",
        palettePlaceholder: "Buscar asignaturas, tareas o escribe un comando...",
        paletteSubjectsGroup: "Asignaturas",
        paletteTasksGroup: "Tareas",
        paletteActionsGroup: "Comandos",
        paletteEmpty: "Sin resultados.",
        paletteTaskCountOne: "1 tarea",
        paletteTaskCountMany: "tareas",
        paletteMoreTasks: "más",
        actionToggleThemeDark: "Cambiar a modo oscuro",
        actionToggleThemeLight: "Cambiar a modo claro",
        actionToggleLanguage: "Cambiar idioma",
        actionOpenSettings: "Abrir ajustes",
        actionOpenTrash: "Abrir papelera",
        actionCloseTrash: "Cerrar papelera",
        actionOpenRoutines: "Ver mis rutinas",
        actionCloseRoutines: "Cerrar rutinas",
        actionGeneratePlan: "Generar plan de SmartCheck",
        actionViewPlan: "Ver plan de hoy",
        actionAddSubject: "Añadir nueva asignatura",
        actionShowAgenda: "Mostrar agenda",
        actionFocusMode: "Activar Modo Foco",
        actionShowTour: "Ver el tour de bienvenida",
        actionConnectAi: "Conectar con Claude, ChatGPT o Gemini",
        actionSendFeedback: "Enviar feedback",
        actionPreviousDay: "Día anterior",
        actionGoToDate: "Ir a una fecha…",
        actionBackToToday: "Volver a hoy"
    },
    en: {
        alertAiAnalyzing: "🧠 SmartCheck is analyzing your tasks...",
        alertAiReady: "Your plan for today is ready!",
        alertAiTimeout: "SmartCheck took too long to respond. Please try again.",
        alertAiError: "Error fetching analysis.",
        alertAiNoTasks: "Add a pending task before requesting a plan.",
        alertRecurringCreated: "Recurring task created. It will appear according to its periodicity starting tomorrow.",
        errCreateTask: "Error creating task",
        errCustomDaysRequired: "Select at least one day of the week",
        errGeneric: "Error",
        errTrash: "Could not send the subject to the trash.",
        errArchive: "Could not change the subject's status.",
        confirmDeleteAccountTitle: "Delete account?",
        confirmDeleteAccount: "Are you sure you want to permanently delete your account? This action cannot be undone.",
        errDeleteAccount: "There was a problem trying to delete the account. Please try again.",
        errLoadData: "Error loading data",
        errCreateSubject: "Could not create the subject. Please try again.",
        greetingMorning: "Good morning,",
        greetingAfternoon: "Good afternoon,",
        greetingNight: "Good evening,",
        noPendingTasks: "You have no pending tasks today!",
        hideAgendaTitle: "Hide agenda (Focus Mode)",
        showAgendaTitle: "Show agenda",
        focusMode: "Focus Mode",
        viewCalendar: "View Calendar",
        addNewSubject: "Add new subject",
        newSubjectTitle: "New subject",
        newSubjectDesc: "Add a new subject to organize your tasks.",
        formName: "Name",
        formDesc: "Description",
        formOptional: "(optional)",
        btnCancel: "Cancel",
        btnSaveSubject: "Save subject",
        perfTitle: "Your performance",
        perfSubtitle: "Consistency history",
        notes: "Notes",
        focusActiveTitle: "Focus Mode Active",
        focusActiveDesc: "The calendar is hidden. Focus on today's tasks to keep your streak going.",
        dismissFocusTip: "Dismiss tip",
        loadingSpace: "Loading your space...",
        openMenu: "Open menu",
        tabAgenda: "Agenda",
        tabTasks: "Tasks",
        tabPerformance: "Progress",
        viewLastPlan: "View today's plan",
        searchPlaceholder: "Search tasks or subjects...",
        searchNoResults: "No tasks or subjects match",
        searchClear: "Clear search",
        remindersUnsupported: "Your browser doesn't support notifications.",
        remindersDenied: "You need to allow notifications in your browser to turn on reminders.",
        remindersEnabledToast: "Reminders on. We'll let you know when a task is about to be due.",
        reminderDueIn: "due in",
        reminderMinutes: "min",
        welcomeTitle: "Welcome to RedCheck!",
        welcomeDesc: "Organize your tasks by subject. Create your first one and SmartCheck AI will help you prioritize.",
        selectTasks: "Select",
        sortByDeadline: "Deadline",
        ttSortByDeadline: "Sort tasks by deadline",
        sortByPriority: "Priority",
        ttSortByPriority: "Sort tasks by priority",
        archivedTrigger: "archived",
        archivedTriggerPlural: "archived",
        cancelSelection: "Cancel",
        tasksSelectedOne: "1 task selected",
        tasksSelectedMany: "tasks selected",
        bulkComplete: "Complete",
        bulkEdit: "Edit",
        bulkDelete: "Delete",
        confirmBulkDeleteTitle: "Delete selected tasks?",
        confirmBulkDelete: "Are you sure you want to delete the selected tasks?",
        bulkCompletedToast: "Tasks completed.",
        bulkDeletedToast: "Tasks deleted.",
        taskDeletedToast: "Task deleted.",
        subjectDeletedToast: "Subject deleted.",
        subjectsSelectedOne: "1 subject selected",
        subjectsSelectedMany: "subjects selected",
        bulkArchive: "Archive",
        confirmBulkDeleteSubjectsTitle: "Delete selected subjects?",
        confirmBulkDeleteSubjects: "Are you sure you want to delete the selected subjects? Their tasks will be deleted too.",
        bulkArchivedSubjectsToast: "Subjects archived.",
        bulkDeletedSubjectsToast: "Subjects deleted.",
        undoBtn: "Undo",
        palettePlaceholder: "Search subjects, tasks, or type a command...",
        paletteSubjectsGroup: "Subjects",
        paletteTasksGroup: "Tasks",
        paletteActionsGroup: "Commands",
        paletteEmpty: "No results.",
        paletteTaskCountOne: "1 task",
        paletteTaskCountMany: "tasks",
        paletteMoreTasks: "more",
        actionToggleThemeDark: "Switch to dark mode",
        actionToggleThemeLight: "Switch to light mode",
        actionToggleLanguage: "Switch language",
        actionOpenSettings: "Open settings",
        actionOpenTrash: "Open trash",
        actionCloseTrash: "Close trash",
        actionOpenRoutines: "View my routines",
        actionCloseRoutines: "Close routines",
        actionGeneratePlan: "Generate SmartCheck plan",
        actionViewPlan: "View today's plan",
        actionAddSubject: "Add new subject",
        actionShowAgenda: "Show agenda",
        actionFocusMode: "Turn on Focus Mode",
        actionShowTour: "Show welcome tour",
        actionConnectAi: "Connect Claude, ChatGPT or Gemini",
        actionSendFeedback: "Send feedback",
        actionPreviousDay: "Previous day",
        actionGoToDate: "Go to date…",
        actionBackToToday: "Back to today"
    }
};

export type MobileView = "tasks" | "agenda" | "performance";

// Module-level (not recreated every render) so it's a stable reference for
// handleSubmitTask's useCallback deps and the post-submit reset below.
const NEW_TASK_INITIAL = { title: "", description: "", deadline: "", priority: "MEDIUM" as TaskPriority, recurrence: DEFAULT_RECURRENCE_STATE };

// All of the dashboard's state, effects and handlers, with no markup.
// DashboardPage calls it once and hands the result to the interface in use,
// so switching interface never fetches again or loses the open day.
export const useDashboard = () => {
    const navigate = useNavigate();
    const { syncWithProfile } = useUiPreferences();
    const { language, toggleLanguage } = useLanguage();
    const { theme, toggleTheme } = useTheme();
    const t = translations[language as keyof typeof translations];
    const confirm = useConfirm();

    const [subjects, setSubjects] = useState<SubjectWithTasks[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
    const [mobileView, setMobileView] = useState<MobileView>("tasks");
    const [openFormSubjectId, setOpenFormSubjectId] = useState<number | null>(null);
    const [openFormSubjectIdTaskId, setOpenFormSubjectIdTaskId] = useState<{subjectId: number; taskId: number} | null>(null);
    const [openFormUpdateSubject, setOpenFormUpdateSubject] = useState<number | null>(null);
    const [openFormNewSubject, setOpenFormNewSubject] = useState<boolean>(false);
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [showFeedbackModal, setShowFeedbackModal] = useState(false);
    const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
    const [showEditAliasModal, setShowEditAliasModal] = useState(false);
    // Opened from the "Notes" button under the heatmap (Performance panel).
    const [showNotesModal, setShowNotesModal] = useState(false);

    // Manifest shortcuts (public/manifest.json's "shortcuts" array) — long-
    // pressing the installed app's icon offers "Today"/"Calendar"/
    // "Settings", each landing here as /dashboard?view=... or ?open=...
    // Handled once on mount and immediately stripped from the URL
    // (replace: true, no extra history entry) so refreshing or navigating
    // back never re-triggers it. Only ever affects mobile (setMobileView
    // has no visible effect on desktop's side-by-side layout), matching
    // where a home-screen-icon shortcut is actually reachable from.
    const [searchParams, setSearchParams] = useSearchParams();
    useEffect(() => {
        const view = searchParams.get("view");
        const open = searchParams.get("open");
        if (!view && !open) return;
        if (view === "agenda") setMobileView("agenda");
        if (open === "settings") setIsSettingsOpen(true);
        setSearchParams({}, { replace: true });
        // Only ever meant to run once, right after landing from a shortcut
        // — searchParams itself isn't a dependency on purpose, since
        // setSearchParams({}) below would otherwise immediately re-trigger it.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const [showCalendar, setShowCalendar] = useState(true);
    const [showTrash, setShowTrash] = useState(false);
    const [showRoutines, setShowRoutines] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const searchInputRef = useRef<HTMLInputElement>(null);

    // Command palette (Ctrl/Cmd+K) — a superset of the inline search above:
    // same task/subject matching, plus jump-to-action commands.
    const [paletteOpen, setPaletteOpen] = useState(false);

    // One-time product tour for new users — shown automatically on first
    // load (see the initial-data effect below), replayable anytime via the
    // command palette's "Show tour" action.
    const [showOnboarding, setShowOnboarding] = useState(false);
    const handleCloseOnboarding = () => {
        localStorage.setItem("rc_onboarding_seen", "true");
        setShowOnboarding(false);
    };

    // Closes Settings before opening Feedback rather than stacking two
    // ModalOverlays — used by both the SettingsModal row and the command
    // palette action below.
    const handleOpenFeedback = () => {
        setIsSettingsOpen(false);
        setShowFeedbackModal(true);
    };

    // Same close-Settings-then-open pattern as handleOpenFeedback above.
    const handleOpenChangePassword = () => {
        setIsSettingsOpen(false);
        setShowChangePasswordModal(true);
    };

    // Same close-Settings-then-open pattern as handleOpenFeedback above.
    const handleOpenEditAlias = () => {
        setIsSettingsOpen(false);
        setShowEditAliasModal(true);
    };

    // "Use RedCheck from your AI" guide (spec: specs/connect-ai.md). Every
    // way in is hidden when redcheck-mcp's URL isn't configured.
    const [isConnectAiOpen, setIsConnectAiOpen] = useState(false);
    const hasMcp = Boolean(import.meta.env.VITE_MCP_URL);
    const handleOpenConnectAi = () => {
        setIsSettingsOpen(false);
        setIsConnectAiOpen(true);
    };
    const handleOpenSettingsFromConnectAi = () => {
        setIsConnectAiOpen(false);
        setIsSettingsOpen(true);
    };

    // Selecting a task result in the command palette surfaces it the same
    // way selecting a subject does (see handleSelectSubjectFromPalette
    // below) — filters the dashboard to just that task via the existing
    // search, rather than jumping straight into its edit form. Searching
    // shouldn't double as "start editing"; if the user wants to edit the
    // task once it's visible, the pencil icon is right there.
    const handleSelectTaskFromPalette = (subjectId: number, taskId: number) => {
        const subject = subjects.find(s => s.id === subjectId);
        const task = subject?.tasks.find(t => t.id === taskId);
        if (!task) return;
        setSearchQuery(task.title);
    };

    // Selecting a subject result in the command palette reuses the existing
    // dashboard search/filter (rather than a dedicated subject-detail view,
    // which doesn't exist here) — it surfaces that subject with all its
    // tasks the same way typing its name into the search bar would.
    const handleSelectSubjectFromPalette = (subjectId: number) => {
        const subject = subjects.find(s => s.id === subjectId);
        if (!subject) return;
        setSearchQuery(subject.name);
    };

    // Bulk task actions — selection is a set of "subjectId:taskId" keys
    // rather than per-subject state, since a selection can span subjects.
    const [selectionMode, setSelectionMode] = useState(false);
    const [selectedTaskKeys, setSelectedTaskKeys] = useState<Set<string>>(new Set());
    // Subject-level counterpart of the above (2026-09-10) — same
    // long-press/multi-select/bulk-toolbar system, applied to subjects
    // instead of tasks. Kept as an entirely separate mode/state rather than
    // reusing selectionMode/selectedTaskKeys: a subject's identity is just
    // its own id (no "subjectId:taskId" compound key needed), and the two
    // modes are mutually exclusive by construction (each entry point exits
    // the other first) rather than needing to coexist.
    const [subjectSelectionMode, setSubjectSelectionMode] = useState(false);
    const [selectedSubjectIds, setSelectedSubjectIds] = useState<Set<number>>(new Set());
    const [archivedPopoverOpen, setArchivedPopoverOpen] = useState(false);

    const taskKey = (subjectId: number, taskId: number) => `${subjectId}:${taskId}`;

    const handleToggleSelectTask = (subjectId: number, taskId: number) => {
        const key = taskKey(subjectId, taskId);
        setSelectedTaskKeys(prev => {
            const next = new Set(prev);
            if (next.has(key)) {
                next.delete(key);
            } else {
                next.add(key);
            }
            // Deselecting the last remaining task exits selection mode on
            // its own, same as a phone's photo-gallery multi-select — no
            // need to hunt for the X/Cancel button once nothing is picked.
            if (next.size === 0) {
                setSelectionMode(false);
            }
            return next;
        });
    };

    const exitSelectionMode = () => {
        setSelectionMode(false);
        setSelectedTaskKeys(new Set());
    };

    // Toolbar-only action (see the selection toolbar below) — editing only
    // makes sense for a single task, so the "Edit" button there only
    // renders when selectedTaskKeys.size === 1. Reuses the same
    // inline-edit-form mechanism the row's own pencil icon uses (hidden
    // during selection mode) — populates updatedTask and opens the form via
    // openFormSubjectIdTaskId — but exits selection mode first, since the
    // row's edit form and the bulk toolbar shouldn't both be on screen.
    const handleEditSelectedTask = () => {
        const [key] = Array.from(selectedTaskKeys);
        if (!key) return;
        const [subjectIdStr, taskIdStr] = key.split(":");
        const subjectId = Number(subjectIdStr);
        const taskId = Number(taskIdStr);
        const task = subjects.find(s => s.id === subjectId)?.tasks.find(t => t.id === taskId);
        if (!task) return;

        exitSelectionMode();

        let formattedDate = "";
        if (task.deadline) {
            const d = new Date(task.deadline);
            d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
            formattedDate = d.toISOString().slice(0, 16);
        }

        setUpdatedTask({
            title: task.title,
            description: task.description || "",
            deadline: formattedDate,
            priority: task.priority
        });
        setOpenFormSubjectIdTaskId({ subjectId, taskId });
    };

    // Mobile-only entry point into selection mode (gallery-style long-press
    // on a task, wired up in TaskItem) — replaces the "Select" button there,
    // which is hidden below the sm: breakpoint. Enters selection mode with
    // the long-pressed task already selected, same as the photo-gallery
    // pattern it's modeled on.
    const handleLongPressSelectTask = (subjectId: number, taskId: number) => {
        exitSubjectSelectionMode();
        setSelectionMode(true);
        setSelectedTaskKeys(new Set([taskKey(subjectId, taskId)]));
    };

    // --- Subject selection (2026-09-10) — same system as tasks above,
    // applied to subjects: mobile-only long-press entry, tap-anywhere-on-
    // the-header toggling, auto-exit on deselecting the last one, and a
    // bulk toolbar (Archive/Delete for any count, Edit for exactly one).
    const handleToggleSelectSubject = (subjectId: number) => {
        setSelectedSubjectIds(prev => {
            const next = new Set(prev);
            if (next.has(subjectId)) {
                next.delete(subjectId);
            } else {
                next.add(subjectId);
            }
            if (next.size === 0) {
                setSubjectSelectionMode(false);
            }
            return next;
        });
    };

    const exitSubjectSelectionMode = () => {
        setSubjectSelectionMode(false);
        setSelectedSubjectIds(new Set());
    };

    // Toolbar-only action — editing only makes sense for a single subject.
    // Reuses the same inline-edit-form mechanism the header's own
    // (selection-mode-hidden) pencil icon uses.
    const handleEditSelectedSubject = () => {
        const [subjectId] = Array.from(selectedSubjectIds);
        if (subjectId === undefined) return;
        const subject = subjects.find(s => s.id === subjectId);
        if (!subject) return;

        exitSubjectSelectionMode();
        setUpdatedSubject({ name: subject.name, description: subject.description || "" });
        setOpenFormUpdateSubject(subjectId);
    };

    const handleLongPressSelectSubject = (subjectId: number) => {
        exitSelectionMode();
        setSubjectSelectionMode(true);
        setSelectedSubjectIds(new Set([subjectId]));
    };

    // Calls the raw API functions directly (not handleArchiveSubject),
    // same reasoning as handleBulkComplete/handleBulkDelete below not
    // calling handleToggleTask/handleDeleteTask: those per-subject
    // handlers have their own single-item toast, which would fire once per
    // subject if just fanned out — this does one bulk toast instead.
    const handleBulkArchiveSubjects = async () => {
        const ids = Array.from(selectedSubjectIds);
        try {
            await Promise.all(ids.map(id => {
                const subject = subjects.find(s => s.id === id);
                const isCurrentlyArchived = subject?.archived || false;
                return archiveSubject(id, !isCurrentlyArchived);
            }));
            toast.success(t.bulkArchivedSubjectsToast);
            exitSubjectSelectionMode();
            await refreshData();
        } catch (err) {
            console.error("Error archiving selected subjects:", err);
            toast.error(t.errGeneric);
        }
    };

    const handleBulkDeleteSubjects = async () => {
        if (!(await confirm({ title: t.confirmBulkDeleteSubjectsTitle, message: t.confirmBulkDeleteSubjects }))) return;
        const ids = Array.from(selectedSubjectIds);
        try {
            await Promise.all(ids.map(id => deleteSubject(id)));
            showUndoToast(t.bulkDeletedSubjectsToast, async () => {
                try {
                    await Promise.all(ids.map(id => restoreSubject(id)));
                    await refreshData();
                } catch {
                    toast.error(t.errGeneric);
                }
            });
            exitSubjectSelectionMode();
            await refreshData();
        } catch (err) {
            console.error("Error deleting selected subjects:", err);
            toast.error(t.errGeneric);
        }
    };

    const handleBulkComplete = async () => {
        // Fired synchronously, before the awaited calls below — see
        // handleToggleTask for why this can't happen after an await.
        if (taskFeedbackEnabled) {
            triggerHapticFeedback();
        }
        const keys = Array.from(selectedTaskKeys);
        try {
            await Promise.all(keys.map(key => {
                const [subjectIdStr, taskIdStr] = key.split(":");
                return toggleTask(Number(subjectIdStr), Number(taskIdStr), true);
            }));
            toast.success(t.bulkCompletedToast);
            exitSelectionMode();
            await refreshData();
        } catch (err) {
            console.error("Error completing selected tasks:", err);
            toast.error(t.errGeneric);
        }
    };

    const handleBulkDelete = async () => {
        if (!(await confirm({ title: t.confirmBulkDeleteTitle, message: t.confirmBulkDelete }))) return;
        const keys = Array.from(selectedTaskKeys);
        try {
            await Promise.all(keys.map(key => {
                const [subjectIdStr, taskIdStr] = key.split(":");
                return deleteTask(Number(subjectIdStr), Number(taskIdStr));
            }));
            showUndoToast(t.bulkDeletedToast, async () => {
                try {
                    await Promise.all(keys.map(key => {
                        const [subjectIdStr, taskIdStr] = key.split(":");
                        return restoreTask(Number(subjectIdStr), Number(taskIdStr));
                    }));
                    await refreshData();
                } catch {
                    toast.error(t.errGeneric);
                }
            });
            exitSelectionMode();
            await refreshData();
        } catch (err) {
            console.error("Error deleting selected tasks:", err);
            toast.error(t.errGeneric);
        }
    };

    // Client-side task reminders — no backend/service worker involved, so
    // this only fires while RedCheck is open (tab or installed PWA), not
    // when the browser/app is closed. See CLAUDE.md for the tradeoff.
    const [remindersEnabled, setRemindersEnabled] = useState(
        () => localStorage.getItem("remindersEnabled") === "true"
    );
    const remindedTaskIdsRef = useRef<Set<number>>(new Set());

    const handleToggleReminders = async () => {
        if (remindersEnabled) {
            setRemindersEnabled(false);
            localStorage.setItem("remindersEnabled", "false");
            return;
        }
        if (typeof Notification === "undefined") {
            toast.error(t.remindersUnsupported);
            return;
        }
        const permission = await Notification.requestPermission();
        if (permission === "granted") {
            setRemindersEnabled(true);
            localStorage.setItem("remindersEnabled", "true");
            toast.success(t.remindersEnabledToast);
        } else {
            toast.error(t.remindersDenied);
        }
    };

    // Sound + haptic feedback on task completion — opt-out (defaults on)
    // rather than opt-in, since it's a subtle, feature-detected touch.
    const [taskFeedbackEnabled, setTaskFeedbackEnabled] = useState(
        () => localStorage.getItem("taskFeedbackEnabled") !== "false"
    );
    const handleToggleTaskFeedback = () => {
        const next = !taskFeedbackEnabled;
        setTaskFeedbackEnabled(next);
        localStorage.setItem("taskFeedbackEnabled", String(next));
    };

    // Whether task chips/cards render inside AgendaView's Day/Week/Month
    // grids — opt-out (defaults on), same pattern as taskFeedbackEnabled
    // above. Doesn't touch calendar navigation or heatmap coloring, only
    // task content itself (see AgendaView's getMergedTasksForDate).
    const [showTasksInCalendar, setShowTasksInCalendar] = useState(
        () => localStorage.getItem("rc_show_tasks_in_calendar") !== "false"
    );
    const handleToggleShowTasksInCalendar = () => {
        const next = !showTasksInCalendar;
        setShowTasksInCalendar(next);
        localStorage.setItem("rc_show_tasks_in_calendar", String(next));
    };

    // Whether Month/Week day cells get colored by completion ratio in
    // AgendaView — opt-out (defaults on), same pattern as the two toggles
    // above. Was local state inside AgendaView itself (same localStorage
    // key, `rc_calendar_heatmap_enabled` — reused as-is here so an existing
    // user's preference carries over) until it moved into Settings
    // (2026-09-10) to sit next to the other calendar-display toggles
    // instead of a separate icon button in the calendar's own header.
    const [heatmapEnabled, setHeatmapEnabled] = useState(
        () => localStorage.getItem("rc_calendar_heatmap_enabled") !== "false"
    );
    const handleToggleHeatmap = () => {
        const next = !heatmapEnabled;
        setHeatmapEnabled(next);
        localStorage.setItem("rc_calendar_heatmap_enabled", String(next));
    };

    // --- Day history (flip back through past days, read only) ---------
    // The day shown lives in the URL (?day=YYYY-MM-DD; none = today), so a
    // reload keeps it and the browser/Android back button returns to today.
    // Entering history pushes one entry and later flips replace it, so that
    // back is always a single step. Bounds load once, without blocking the
    // dashboard (undefined = still loading, null = failed or no history).
    const [historyBounds, setHistoryBounds] = useState<DayHistoryBounds | null | undefined>(undefined);
    const todayDate = todayIso();
    const historyDate = resolveDayParam(searchParams.get("day"), todayDate, historyBounds);
    const historyEntryPushedRef = useRef(false);
    // DayNavigator's date picker, held here so the command palette's
    // "Go to date…" can open it and Escape closes it before anything else.
    const [historyPickerOpen, setHistoryPickerOpen] = useState(false);

    const navigateToDay = useCallback((day: string | null) => {
        if (day === historyDate) return;
        if (taskFeedbackEnabled) triggerHapticFeedback(15);
        if (day === null) {
            if (historyEntryPushedRef.current) {
                historyEntryPushedRef.current = false;
                navigate(-1);
            } else {
                setSearchParams(prev => {
                    const next = new URLSearchParams(prev);
                    next.delete("day");
                    return next;
                }, { replace: true });
            }
            return;
        }
        // Selection mode belongs to today's list; it never survives a flip.
        setSelectionMode(false);
        setSelectedTaskKeys(new Set());
        setSubjectSelectionMode(false);
        setSelectedSubjectIds(new Set());
        const fromToday = historyDate === null;
        setSearchParams(prev => {
            const next = new URLSearchParams(prev);
            next.set("day", day);
            return next;
        }, { replace: !fromToday });
        if (fromToday) historyEntryPushedRef.current = true;
    }, [historyDate, taskFeedbackEnabled, navigate, setSearchParams]);

    // Desktop-only dismissible tip inside the Focus Mode performance panel.
    // Persisted in sessionStorage (not plain state) so it stays dismissed
    // across refreshes/navigation within the same session, but reappears
    // the next time the user logs in (Sidebar's logout clears the flag).
    const [focusTipDismissed, setFocusTipDismissed] = useState(
        () => sessionStorage.getItem("focusTipDismissed") === "true"
    );
    const handleDismissFocusTip = () => {
        sessionStorage.setItem("focusTipDismissed", "true");
        setFocusTipDismissed(true);
    };

    const [deletingSubjects, setDeletingSubjects] = useState<number[]>([]);
    const [addingSubjects, setAddingSubjects] = useState<number[]>([]);
    const [addingTasks, setAddingTasks] = useState<number[]>([]);
    const [deletingTasks, setDeletingTasks] = useState<number[]>([]);
    // Tracks the pending optimistic-removal setTimeout for each in-flight
    // soft-delete (see handleDeleteTask/handleDeleteSubject), so an Undo
    // click can cancel it before it fires — otherwise a fast undo could
    // race the timeout and get the just-restored item filtered right back
    // out of local state.
    const taskDeleteTimeoutsRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());
    const subjectDeleteTimeoutsRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());
    const [username, setUsername] = useState("");
    // The dashboard greeting ("Buenos días, X") uses this, not the raw
    // username — defaults to the username itself until the user picks a
    // custom one from Settings (see redcheck-backend's getDisplayAlias).
    const [alias, setAlias] = useState("");
    const [userEmail, setUserEmail] = useState("");
    const [hasPassword, setHasPassword] = useState(true);
    const [isAdmin, setIsAdmin] = useState(false);
    const [updatedSubject, setUpdatedSubject] = useState({ name: "", description: "" });
    const [newTask, setNewTask] = useState<{ title: string; description: string; deadline: string; priority: TaskPriority; recurrence: RecurrenceState }>(NEW_TASK_INITIAL);
    const [updatedTask, setUpdatedTask] = useState<{ title: string; description: string; deadline: string; priority: TaskPriority }>({ title: "", description: "", deadline: "", priority: "MEDIUM" });
    const [newSubject, setNewSubject] = useState({ name: "", description: "" });
    // Mutually exclusive: these are two alternative orderings for the same
    // list, not independent filters, so turning one on turns the other off
    // rather than trying to define how they'd combine (which should win as
    // the primary key?).
    const [sortByPriority, setSortByPriority] = useState(false);
    const [sortByDeadline, setSortByDeadline] = useState(false);
    const handleToggleSortByPriority = () => {
        setSortByPriority(v => !v);
        setSortByDeadline(false);
    };
    const handleToggleSortByDeadline = () => {
        setSortByDeadline(v => !v);
        setSortByPriority(false);
    };

    // Functional-updater form (not `{ ...newTask, ... }` reading the outer
    // closure directly) so these can be useCallback'd with an empty
    // dependency array — a stable reference regardless of how often
    // newTask/updatedTask/updatedSubject themselves change, which matters
    // once they're passed into a React.memo'd child (SubjectSection/
    // OverdueSection): a callback that changes identity on every keystroke
    // would defeat the memoization.
    const handleChangeTask = useCallback((e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setNewTask(prev => ({ ...prev, [e.target.name]: e.target.value }));
    }, []);
    const handleChangeNewTaskRecurrence = useCallback((next: RecurrenceState) => {
        setNewTask(prev => ({ ...prev, recurrence: next }));
    }, []);
    const handleChangeUpdateTask = useCallback((e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setUpdatedTask(prev => ({ ...prev, [e.target.name]: e.target.value }));
    }, []);
    const handleChangeUpdateSubject = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        setUpdatedSubject(prev => ({ ...prev, [e.target.name]: e.target.value }));
    }, []);
    const handleChangeSubject = (e: React.ChangeEvent<HTMLInputElement>) => { setNewSubject({ ...newSubject, [e.target.name]: e.target.value}); }

    const [isAiModalOpen, setIsAiModalOpen] = useState(false);
    const [aiPlanData, setAiPlanData] = useState<SmartCheckAiData | null>(null);
    const [isAiLoading, setIsAiLoading] = useState(false);
    const [aiNotificationReady, setAiNotificationReady] = useState(false);
    // Replies the developer sent to this user's feedback (developer
    // dashboard → backend FEEDBACK_REPLY notifications), shown in the bell.
    const [feedbackReplies, setFeedbackReplies] = useState<AppNotification[]>([]);
    
    const handleGenerateAiPlan = async () => {
        // Guards every entry point (SmartCheckButton, command palette) at
        // the one place they all funnel through — asking the engine to
        // prioritize an empty task list used to leave it (and the polling
        // loop below) hanging with nothing to ever return (2026-09-10).
        // The button/palette action are also hidden/disabled when there
        // are no pending tasks, but this stays as the real guard since
        // the backend can't be trusted to only ever be called from there.
        if (totalPending === 0) {
            toast.error(t.alertAiNoTasks);
            return;
        }
        setIsAiLoading(true);
        const toastId = toast.loading(t.alertAiAnalyzing);
        try {
            await dailyAnalysis(language);
        } catch (error) {
            console.warn("dailyAnalysis() threw an error, but we continue polling:", error);
        }

        pollForAnalysis()
            .then((analysis) => {
                setAiPlanData(analysis);
                setAiNotificationReady(true);
                toast.success(t.alertAiReady, { id: toastId });
            })
            .catch((err) => {
                if (err?.message === "TIMEOUT") {
                    toast.error(t.alertAiTimeout, { id: toastId });
                } else {
                    console.error("Error during polling:", err);
                    toast.error(t.alertAiError, { id: toastId });
                }
            })
            .finally(() => {
                setIsAiLoading(false);
            });
    };

    // The plan the backend already has for today, so a reload doesn't lose it.
    // Read once per visit and in silence; no plan and a failure look the same.
    const todaysPlanReadRef = useRef(false);
    const loadTodaysPlan = useCallback(async () => {
        if (todaysPlanReadRef.current) return;
        todaysPlanReadRef.current = true;
        try {
            const plan = parsePlan(await getTodaysAnalysis());
            // One generated in the meantime is newer.
            if (plan) setAiPlanData(current => current ?? plan);
        } catch {
            // No plan yet.
        }
    }, []);

    const handleOpenAiModal = () => {
        if (aiPlanData) {
            setIsAiModalOpen(true);
            setAiNotificationReady(false);
        }
    };

    const handleSubmitTask = useCallback(async (e: React.FormEvent, subjectId: number) => {
        e.preventDefault();
        setError(null);
        if (!isRecurrenceStateValid(newTask.recurrence)) {
            setError(t.errCustomDaysRequired);
            return;
        }
        try {
            if (newTask.recurrence.recurrence === "NONE") {
                const response = await addNewTask(subjectId, {
                    title: newTask.title,
                    description: newTask.description,
                    deadline: newTask.deadline,
                    priority: newTask.priority
                });

                setAddingTasks(prev => [...prev, response.id]);
                setSubjects(prev => prev.map(subject => subject.id !== subjectId ? subject : { ...subject, tasks: [...subject.tasks, response] }));
                setOpenFormSubjectId(null);

                setTimeout(() => {
                    setNewTask(NEW_TASK_INITIAL);
                }, 500);

                setTimeout(() => {
                    setAddingTasks(prev => prev.filter(id => id !== response.id));
                }, 50);

            } else {
                await addRecurringTask(subjectId, {
                    title: newTask.title,
                    description: newTask.description,
                    periodicidad: resolveFrequency(newTask.recurrence.recurrence, newTask.recurrence.customMode, newTask.recurrence.customDays, newTask.recurrence.monthDay),
                    time: newTask.recurrence.time,
                    endDate: newTask.recurrence.endDate
                });
                toast.success(t.alertRecurringCreated);

                setOpenFormSubjectId(null);
                setTimeout(() => {
                    setNewTask(NEW_TASK_INITIAL);
                }, 500);
            }
        } catch {
            setError(t.errCreateTask);
        }
    }, [newTask, t.alertRecurringCreated, t.errCreateTask, t.errCustomDaysRequired]);

    const handleUpdateTask = useCallback(async (e: React.FormEvent, subjectId: number, taskId: number) => {
        e.preventDefault();
        setError(null);
        try {
            const response = await updateTask(subjectId, taskId, updatedTask);
            setSubjects(prev => prev.map(subject => subject.id !== subjectId ? subject : { ...subject, tasks: subject.tasks.map(task => task.id !== taskId ? task : response) }));
            setOpenFormSubjectIdTaskId(null);
            setUpdatedTask({title: "", description: "", deadline: "", priority: "MEDIUM"});
        } catch { setError(t.errGeneric); }
    }, [updatedTask, t.errGeneric]);

    // Stable identity (no external deps) — referenced from several
    // useCallback-memoized handlers below (undo-delete flows), so it needs
    // to stay the same function across renders rather than being recreated.
    const refreshData = useCallback(async () => {
        try {
            const subjectsWithTasks = await getSubjectsWithTasks();
            setSubjects(subjectsWithTasks);
        } catch (err) {
            console.error("Error refreshing the dashboard:", err);
        }
    }, []);

    // --- Pull-to-refresh (mobile Tasks panel) --------------------------
    // A native list-refresh gesture: drag down from the very top of the
    // Tasks panel to re-fetch, instead of relying on the browser's own
    // page-reload pull-to-refresh (which reloads the whole app, loses
    // scroll position/open forms, and doesn't exist at all once installed
    // as a standalone PWA). The panel's own `overscroll-y-contain` (see its
    // className below) stops Chrome from ALSO triggering its native
    // page-reload pull-to-refresh at the same scroll boundary this gesture
    // watches — without it, both would visibly compete for the same drag.
    // PULL_MAX_PX caps how far the indicator can be
    // dragged out (with resistance past that point feeling wrong via
    // PULL_RESISTANCE), PULL_COMMIT_PX is how far a release still counts
    // as "let go while committed" rather than "cancelled".
    const PULL_MAX_PX = 80;
    const PULL_COMMIT_PX = 56;
    const PULL_RESISTANCE = 0.5;
    const tasksScrollRef = useRef<HTMLDivElement>(null);
    const pullStartYRef = useRef<number | null>(null);
    const [pullDistance, setPullDistance] = useState(0);
    const [isPulling, setIsPulling] = useState(false);
    const [isRefreshingTasks, setIsRefreshingTasks] = useState(false);
    const pullCommittedRef = useRef(false);

    // Page-flip swipe (day history): right goes back a day, left forward.
    // The decision itself is decideSwipe (utils/dayHistory.ts). On today's
    // list, task rows have their own horizontal swipe (complete/delete,
    // `touch-pan-y` rows), so a flip only starts outside them there; past
    // days have no row gestures, so the whole panel flips.
    const pageSwipeStartRef = useRef<{ x: number; y: number } | null>(null);

    const handleTasksPanelTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
        const touch = e.touches[0];
        const target = e.target as Element | null;
        const onTaskRow = historyDate === null && Boolean(target?.closest?.(".touch-pan-y"));
        pageSwipeStartRef.current = onTaskRow ? null : { x: touch.clientX, y: touch.clientY };

        // Pull-to-refresh re-fetches today's list, so it's off in history.
        if (historyDate !== null) return;
        if (isRefreshingTasks || (tasksScrollRef.current?.scrollTop ?? 0) > 0) return;
        pullStartYRef.current = e.touches[0].clientY;
        pullCommittedRef.current = false;
    };

    const handleTasksPanelTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
        const startY = pullStartYRef.current;
        if (startY === null || isRefreshingTasks) return;
        // Bail (rather than snapping to 0) the instant the panel has
        // scrolled away from the top — e.g. a fast scroll gesture that
        // started before this render saw scrollTop catch up — so a normal
        // scroll never gets hijacked mid-gesture.
        if ((tasksScrollRef.current?.scrollTop ?? 0) > 0) {
            pullStartYRef.current = null;
            setIsPulling(false);
            setPullDistance(0);
            return;
        }
        const deltaY = e.touches[0].clientY - startY;
        if (deltaY <= 0) {
            if (isPulling) { setIsPulling(false); setPullDistance(0); }
            return;
        }
        setIsPulling(true);
        const distance = Math.min(PULL_MAX_PX, deltaY * PULL_RESISTANCE);
        setPullDistance(distance);
        if (!pullCommittedRef.current && distance >= PULL_COMMIT_PX) {
            pullCommittedRef.current = true;
            if (localStorage.getItem("taskFeedbackEnabled") !== "false") triggerHapticFeedback();
        } else if (pullCommittedRef.current && distance < PULL_COMMIT_PX) {
            pullCommittedRef.current = false;
        }
    };

    const handleTasksPanelTouchEnd = async (e?: React.TouchEvent<HTMLDivElement>) => {
        const swipeStart = pageSwipeStartRef.current;
        pageSwipeStartRef.current = null;
        const end = e?.changedTouches?.[0];
        if (swipeStart && end && e?.type === "touchend") {
            const direction = decideSwipe({
                startX: swipeStart.x, startY: swipeStart.y,
                endX: end.clientX, endY: end.clientY,
                viewportWidth: window.innerWidth,
            });
            const target = direction === "previous" ? previousDay(historyDate, historyBounds)
                : direction === "next" ? nextDay(historyDate, historyBounds)
                : undefined;
            if (target !== undefined) navigateToDay(target);
        }

        const wasCommitted = pullCommittedRef.current;
        pullStartYRef.current = null;
        pullCommittedRef.current = false;
        setIsPulling(false);
        setPullDistance(0);
        if (!wasCommitted) return;
        setIsRefreshingTasks(true);
        await refreshData();
        setIsRefreshingTasks(false);
    };

    // Every delete in this app is a soft-delete (goes to Trash, see
    // TrashView) — so a quick "Undo" toast right after the action is a much
    // faster recovery path than navigating to Trash and restoring it there.
    // Built on toast.custom rather than the Toaster's built-in styling since
    // it needs its own dedicated action button; the toastObj param is
    // deliberately not named `t` to avoid shadowing the translations dict.
    const showUndoToast = useCallback((message: string, onUndo: () => void) => {
        toast.custom((toastObj) => (
            <div
                className={`flex items-center gap-1 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 shadow-lg rounded-2xl pl-4 pr-1.5 py-1.5 transition-opacity duration-200 ${toastObj.visible ? "opacity-100" : "opacity-0"}`}
            >
                <span className="text-sm font-medium text-gray-700 dark:text-gray-200 mr-1">{message}</span>
                <button
                    onClick={() => {
                        onUndo();
                        toast.dismiss(toastObj.id);
                    }}
                    className="shrink-0 px-3 py-1.5 text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 active:scale-95 rounded-xl transition-all duration-150"
                >
                    {t.undoBtn}
                </button>
            </div>
        ), { duration: 5000 });
    }, [t.undoBtn]);

    const handleDeleteTask = useCallback(async (subjectId: number, taskId: number) => {
        setError(null);
        try {
            setDeletingTasks(prev => [...prev, taskId]);
            await deleteTask(subjectId, taskId);
            const timeoutId = setTimeout(() => {
                setSubjects(current => current.map(subject =>
                    subject.id !== subjectId
                        ? subject
                        : { ...subject, tasks: subject.tasks.filter(task => task.id !== taskId) }
                ));
                setDeletingTasks(prev => prev.filter(id => id !== taskId));
                taskDeleteTimeoutsRef.current.delete(taskId);
            }, 400);
            taskDeleteTimeoutsRef.current.set(taskId, timeoutId);

            showUndoToast(t.taskDeletedToast, async () => {
                clearTimeout(taskDeleteTimeoutsRef.current.get(taskId));
                taskDeleteTimeoutsRef.current.delete(taskId);
                setDeletingTasks(prev => prev.filter(id => id !== taskId));
                try {
                    await restoreTask(subjectId, taskId);
                    await refreshData();
                } catch {
                    toast.error(t.errGeneric);
                }
            });
        } catch(err) {
            console.error("Error deleting the task:", err);
            setDeletingTasks(prev => prev.filter(id => id !== taskId));
        }
    }, [showUndoToast, t.taskDeletedToast, t.errGeneric, refreshData]);

    // Task create/edit/delete triggered from AgendaView (calendar), kept
    // separate from the inline-form handlers above since the calendar has
    // its own self-contained modal (CalendarTaskModal) rather than the
    // per-subject inline form state (newTask/updatedTask) — it needs to
    // work standalone even when the Tasks panel isn't on screen (mobile's
    // Agenda tab). Both paths converge on the same `subjects` state.
    const handleCalendarCreateTask = useCallback(async (subjectId: number, data: TaskRequest) => {
        const response = await addNewTask(subjectId, data);
        setSubjects(prev => prev.map(subject => subject.id !== subjectId ? subject : { ...subject, tasks: [...subject.tasks, response] }));
    }, []);

    const handleCalendarUpdateTask = useCallback(async (subjectId: number, taskId: number, data: TaskRequest) => {
        const response = await updateTask(subjectId, taskId, data);
        setSubjects(prev => prev.map(subject => subject.id !== subjectId ? subject : { ...subject, tasks: subject.tasks.map(task => task.id !== taskId ? task : response) }));
    }, []);

    const handleCalendarDeleteTask = useCallback(async (subjectId: number, taskId: number) => {
        await deleteTask(subjectId, taskId);
        setSubjects(prev => prev.map(subject => subject.id !== subjectId ? subject : { ...subject, tasks: subject.tasks.filter(task => task.id !== taskId) }));
        showUndoToast(t.taskDeletedToast, async () => {
            try {
                await restoreTask(subjectId, taskId);
                await refreshData();
            } catch {
                toast.error(t.errGeneric);
            }
        });
    }, [showUndoToast, t.taskDeletedToast, t.errGeneric, refreshData]);

    const handleDeleteSubject = useCallback(async (subjectId: number) => {
        setError(null);
        try {
            setDeletingSubjects(prev => [...prev, subjectId]);
            await deleteSubject(subjectId);
            const timeoutId = setTimeout(() => {
                setSubjects(current => current.filter(subject => subject.id !== subjectId));
                setDeletingSubjects(prev => prev.filter(id => id !== subjectId));
                subjectDeleteTimeoutsRef.current.delete(subjectId);
            }, 400);
            subjectDeleteTimeoutsRef.current.set(subjectId, timeoutId);

            showUndoToast(t.subjectDeletedToast, async () => {
                clearTimeout(subjectDeleteTimeoutsRef.current.get(subjectId));
                subjectDeleteTimeoutsRef.current.delete(subjectId);
                setDeletingSubjects(prev => prev.filter(id => id !== subjectId));
                try {
                    await restoreSubject(subjectId);
                    await refreshData();
                } catch {
                    toast.error(t.errGeneric);
                }
            });
        } catch(err) {
            console.error("Error sending to trash:", err);
            setError(t.errTrash);
            setDeletingSubjects(prev => prev.filter(id => id !== subjectId));
        }
    }, [t.errTrash, t.subjectDeletedToast, t.errGeneric, showUndoToast, refreshData]);

    const handleUpdateSubject = useCallback(async (e: React.FormEvent, subjectId: number) => {
        e.preventDefault();
        setError(null);
        try {
            const response = await updateSubject(subjectId, updatedSubject);
            setSubjects(prev => prev.map(subject => subject.id !== subjectId ? subject : { ...subject, ...response, tasks: subject.tasks }));
            setOpenFormUpdateSubject(null);
            setUpdatedSubject({ name: "", description: "" });
        } catch { setError(t.errGeneric); }
    }, [updatedSubject, t.errGeneric]);

    const handleArchiveSubject = useCallback(async (subjectId: number) => {
        try {
            const subject = subjects.find(s => s.id === subjectId);
            const isCurrentlyArchived = subject?.archived || false;
            const response = await archiveSubject(subjectId, !isCurrentlyArchived);
            setSubjects(prev => prev.map(s =>
                s.id !== subjectId ? s : { ...s, ...response, tasks: s.tasks }
            ));
        } catch (err) {
            console.error("Error archiving/unarchiving:", err);
            toast.error(t.errArchive);
        }
    }, [subjects, t.errArchive]);

    const handleDeleteAccount = async () => {
        if (await confirm({ title: t.confirmDeleteAccountTitle, message: t.confirmDeleteAccount })) {
            try {
                await deleteUser();
                localStorage.removeItem("token");
                navigate("/login");
            } catch {
                toast.error(t.errDeleteAccount);
            }
        }
    };

    // Updated to use the translated greetings
    const getGreeting = (name: string): string => {
        const hour = new Date().getHours();
        if (hour >= 6 && hour < 12) return `${t.greetingMorning} ${name}`;
        if (hour >= 12 && hour < 21) return `${t.greetingAfternoon} ${name}`;
        return `${t.greetingNight} ${name}`;
    };

    useEffect(() => {
        const fetchInitialData = async () => {
            try {
                const profile = await getUsername();
                setUsername(profile.username);
                setAlias(profile.alias);
                setUserEmail(profile.email);
                setHasPassword(profile.hasPassword);
                setIsAdmin(profile.isAdmin);
                syncWithProfile(profile);
                // Non-blocking: a failure here must never break the dashboard.
                getUnreadFeedbackReplies().then(setFeedbackReplies).catch(() => {});
                // Same: without bounds, going back is just disabled.
                getHistoryBounds().then(setHistoryBounds).catch(() => setHistoryBounds(null));
                await refreshData();
                if (localStorage.getItem("rc_onboarding_seen") !== "true") {
                    setShowOnboarding(true);
                }
            } catch {
                setError(t.errLoadData);
            } finally {
                setLoading(false); 
            }
        };
    
        fetchInitialData();
        // Intentionally run once on mount only — including `t` would refetch
        // the whole dashboard every time the user toggles the UI language.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Polls pending tasks for ones about to become due and fires an in-app
    // toast + browser Notification for each (once per task, tracked in
    // remindedTaskIdsRef so it doesn't repeat every tick). Runs against the
    // full `subjects`, not the search-filtered list, since reminders
    // shouldn't depend on what's currently being searched for.
    useEffect(() => {
        if (!remindersEnabled) return;

        const REMINDER_WINDOW_MS = 30 * 60 * 1000;

        const checkDeadlines = () => {
            const now = Date.now();
            subjects.forEach(subject => {
                subject.tasks.forEach(task => {
                    if (task.completed || task.overdue || !task.deadline) return;
                    const msUntilDue = new Date(task.deadline).getTime() - now;
                    if (msUntilDue <= 0 || msUntilDue > REMINDER_WINDOW_MS) return;
                    if (remindedTaskIdsRef.current.has(task.id)) return;

                    remindedTaskIdsRef.current.add(task.id);
                    const minutesLeft = Math.max(1, Math.round(msUntilDue / 60000));
                    const message = `${task.title}: ${t.reminderDueIn} ${minutesLeft} ${t.reminderMinutes}`;

                    toast(message, { icon: "⏰" });
                    // `remindersEnabled` only ever becomes true right after
                    // requestPermission() resolved "granted" (see
                    // handleToggleReminders), so that's trusted here rather
                    // than re-reading the static Notification.permission —
                    // that getter can lag behind the resolved permission
                    // (observed in headless/CDP-driven browsers, and not
                    // worth the fragility even elsewhere). The try/catch is
                    // the real safety net, e.g. if permission was revoked
                    // at the OS level after the fact.
                    if (typeof Notification !== "undefined") {
                        try {
                            new Notification("RedCheck", { body: message, icon: "/icons/icon-192.png" });
                        } catch (err) {
                            console.warn("Could not show a browser notification:", err);
                        }
                    }
                });
            });
        };

        checkDeadlines();
        const interval = setInterval(checkDeadlines, 60 * 1000);
        return () => clearInterval(interval);
    }, [remindersEnabled, subjects, t]);

    // Client-side search across subject names and task titles — cheap
    // enough not to need debouncing at this data scale. A subject whose
    // own name matches keeps all its tasks; otherwise only its matching
    // tasks are kept, and the subject is dropped entirely if none match.
    // Both the main task list and OverdueSection read from this, so
    // filtering stays in one place instead of being duplicated per view.
    const filteredSubjects = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        if (!query) return subjects;

        return subjects.reduce<SubjectWithTasks[]>((acc, subject) => {
            if (subject.name.toLowerCase().includes(query)) {
                acc.push(subject);
                return acc;
            }
            const matchingTasks = subject.tasks.filter(task => task.title.toLowerCase().includes(query));
            if (matchingTasks.length > 0) {
                acc.push({ ...subject, tasks: matchingTasks });
            }
            return acc;
        }, []);
    }, [subjects, searchQuery]);

    // "Sort by priority"/"sort by deadline" toggles (mutually exclusive —
    // see handleToggleSortByPriority/handleToggleSortByDeadline) applied on
    // top of the search filter above — read by both the Tasks panel and
    // OverdueSection, same as filteredSubjects itself, so the two stay
    // consistent with each other.
    const displaySubjects = useMemo(() => {
        if (sortByPriority) {
            return filteredSubjects.map(subject => ({ ...subject, tasks: sortTasksByPriority(subject.tasks) }));
        }
        if (sortByDeadline) {
            return filteredSubjects.map(subject => ({ ...subject, tasks: sortTasksByDeadline(subject.tasks) }));
        }
        return filteredSubjects;
    }, [filteredSubjects, sortByPriority, sortByDeadline]);

    // Feeds the archived-subjects popover trigger in the bulk-actions row —
    // computed from the unfiltered `subjects` (not filteredSubjects) since
    // archived subjects aren't part of the search-filtered active list to
    // begin with.
    const archivedSubjects = useMemo(() => subjects.filter(s => s.archived), [subjects]);

    // Global keyboard shortcuts: Ctrl/Cmd+K opens the command palette (a
    // superset of the inline search — see CommandPalette.tsx), Escape backs
    // out of whatever's open — mobile drawer, trash view, an inline form —
    // one layer at a time, or clears the search as a last resort. Modals
    // built on ModalOverlay (Settings/SmartCheck/recurring routines/command
    // palette) handle their own Escape, so this skips its cascade while one
    // of the page-level ones is open, to avoid a single keypress closing
    // two things at once.
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
                e.preventDefault();
                setPaletteOpen(true);
                return;
            }

            if (e.key !== "Escape") return;
            if (isSettingsOpen || isAiModalOpen || paletteOpen || showFeedbackModal || showChangePasswordModal || showEditAliasModal || showNotesModal || isConnectAiOpen) return;

            if (historyPickerOpen) {
                // Only the picker: Escape never also leaves the past day.
                setHistoryPickerOpen(false);
            } else if (mobileSidebarOpen) {
                setMobileSidebarOpen(false);
            } else if (historyDate !== null && !showTrash && !showRoutines) {
                navigateToDay(null);
            } else if (showTrash) {
                setShowTrash(false);
            } else if (showRoutines) {
                setShowRoutines(false);
            } else if (openFormNewSubject) {
                setOpenFormNewSubject(false);
            } else if (openFormSubjectId !== null) {
                setOpenFormSubjectId(null);
            } else if (openFormUpdateSubject !== null) {
                setOpenFormUpdateSubject(null);
            } else if (openFormSubjectIdTaskId !== null) {
                setOpenFormSubjectIdTaskId(null);
            } else if (selectionMode) {
                exitSelectionMode();
            } else if (subjectSelectionMode) {
                exitSubjectSelectionMode();
            } else if (searchQuery) {
                setSearchQuery("");
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [
        isSettingsOpen,
        isAiModalOpen,
        paletteOpen,
        showFeedbackModal,
        showChangePasswordModal,
        showEditAliasModal,
        showNotesModal,
        isConnectAiOpen,
        mobileSidebarOpen,
        showTrash,
        showRoutines,
        openFormNewSubject,
        openFormSubjectId,
        openFormUpdateSubject,
        openFormSubjectIdTaskId,
        selectionMode,
        subjectSelectionMode,
        searchQuery,
        historyDate,
        navigateToDay,
        historyPickerOpen
    ]);

    const subjectStats = useMemo(() => {
        const totalPendingTasks = subjects.reduce((acc, curr) => {
            const pendingInSubject = curr.tasks?.filter(t => !t.completed).length || 0;
            return acc + pendingInSubject;
        }, 0);

        if (totalPendingTasks === 0) return []; 

        const rawStats = subjects.map(subject => {
            const pendingInSubject = subject.tasks?.filter(t => !t.completed).length || 0;
            return {
                id: subject.id,
                name: subject.name,
                percent: Math.round((pendingInSubject / totalPendingTasks) * 100)
            };
        });

        const top3Stats = rawStats
            .filter(stat => stat.percent > 0)
            .sort((a, b) => b.percent - a.percent)
            .slice(0, 3);

        return top3Stats.map((stat) => {
            const color = getSubjectColor(stat.id);
            return {
                ...stat,
                colorClass: color.dot,
                hoverTextClass: color.hoverText
            };
        });

    }, [subjects]);

    const handleToggleTask = useCallback(async (subjectId: number, taskId: number) => {
        const subject = subjects.find(s => s.id === subjectId);
        const task = subject?.tasks.find(t => t.id === taskId);
        if (!task) return;
        const willBeCompleted = !task.completed;
        // Fired synchronously, before the `await` below — the Vibration
        // API needs an active user gesture, and that gesture context
        // doesn't survive crossing an await on mobile (see feedback.ts).
        if (willBeCompleted && taskFeedbackEnabled) {
            triggerHapticFeedback();
        }
        try {
            await toggleTask(subjectId, taskId, willBeCompleted);
            setSubjects(prev => prev.map(subject => subject.id !== subjectId ? subject : { ...subject, tasks: subject.tasks.map(task => task.id !== taskId ? task : { ...task, completed: willBeCompleted }) }));
        } catch { console.error("Error updating the task"); }
    }, [subjects, taskFeedbackEnabled]);

    const handleSubmitSubject = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault(); 
        setError(null); 
        try {
            const response = await postSubject(newSubject);
            const newlyCreatedSubject = { ...response, tasks: [] };
            
            setAddingSubjects(prev => [...prev, newlyCreatedSubject.id]);
            setSubjects([...subjects, newlyCreatedSubject]);
            setOpenFormNewSubject(false);
            
            setTimeout(() => {
                setNewSubject({ name: "", description: "" });
            }, 500); 
            
            setTimeout(() => {
                setAddingSubjects(prev => prev.filter(id => id !== newlyCreatedSubject.id));
            }, 50);
            
        } catch(err) { 
            console.error("Error creating subject:", err);
            setError(t.errCreateSubject); 
        } 
    };

    const totalPending = useMemo(
        () => subjects.reduce((acc, subject) => acc + subject.tasks.filter(t => !t.completed).length, 0),
        [subjects]
    );
    const totalPendingOverdue = useMemo(
        () => subjects.reduce((acc, subject) => acc + subject.tasks.filter(t => !t.completed && t.overdue).length, 0),
        [subjects]
    );

    // Fires a confetti burst the moment totalPending drops to 0 — but only
    // when that's an actual transition from >0 (i.e. the user just cleared
    // their last task), never on a fresh load that's already empty. The ref
    // starting at null (not 0) is what makes that distinction possible.
    const prevTotalPendingRef = useRef<number | null>(null);
    const [celebrationTrigger, setCelebrationTrigger] = useState(0);
    useEffect(() => {
        if (prevTotalPendingRef.current !== null && prevTotalPendingRef.current > 0 && totalPending === 0) {
            setCelebrationTrigger(c => c + 1);
        }
        prevTotalPendingRef.current = totalPending;
    }, [totalPending]);

    // App icon badge (Badging API) — shows the pending-task count on the
    // home screen/dock icon while the app is closed or backgrounded, the
    // same way Mail badges its unread count. Feature-detected: only
    // Chromium-based browsers on Android/desktop and Safari on iOS/macOS
    // (installed as a PWA) implement this at all, so every call is guarded
    // and wrapped — an unsupported browser just silently does nothing,
    // never a console error. setAppBadge(0) is explicitly avoided in favor
    // of clearAppBadge() — some implementations render a literal "0" badge
    // otherwise, which is worse than no badge at all.
    useEffect(() => {
        if (!("setAppBadge" in navigator)) return;
        try {
            if (totalPending > 0) {
                navigator.setAppBadge(totalPending)?.catch(() => {});
            } else {
                navigator.clearAppBadge?.()?.catch(() => {});
            }
        } catch {
            // Some browsers throw synchronously (e.g. permission/context
            // issues) rather than rejecting the promise — either way, this
            // is a cosmetic nicety, never worth surfacing to the user.
        }
    }, [totalPending]);

    // Command palette actions — contextual (label/icon depend on current
    // state, e.g. Trash open/closed, Focus Mode on/off).
    // Plain array, not memoized: two of its entries close over
    // handleGenerateAiPlan/handleOpenAiModal, which are recreated every
    // render anyway, so a useMemo here would recompute every render
    // regardless — not worth the false promise of caching.
    const paletteActions: CommandAction[] = [
        {
            id: "toggle-theme",
            label: theme === "light" ? t.actionToggleThemeDark : t.actionToggleThemeLight,
            icon: theme === "light" ? Moon : Sun,
            onSelect: toggleTheme,
        },
        {
            id: "toggle-language",
            label: t.actionToggleLanguage,
            icon: Languages,
            onSelect: toggleLanguage,
        },
        {
            id: "open-settings",
            label: t.actionOpenSettings,
            icon: Settings,
            onSelect: () => setIsSettingsOpen(true),
        },
        {
            id: "toggle-trash",
            label: showTrash ? t.actionCloseTrash : t.actionOpenTrash,
            icon: Trash2,
            onSelect: () => {
                if (showTrash) {
                    setShowTrash(false);
                    refreshData();
                } else {
                    setShowTrash(true);
                }
            },
        },
        {
            id: "toggle-routines",
            label: showRoutines ? t.actionCloseRoutines : t.actionOpenRoutines,
            icon: Repeat,
            onSelect: () => {
                if (showRoutines) {
                    setShowRoutines(false);
                    refreshData();
                } else {
                    setShowRoutines(true);
                    setShowTrash(false);
                }
            },
        },
        ...(!isAiLoading && totalPending > 0 ? [{
            id: "generate-plan",
            label: t.actionGeneratePlan,
            icon: Sparkles,
            onSelect: handleGenerateAiPlan,
        }] : []),
        ...(aiPlanData ? [{
            id: "view-plan",
            label: t.actionViewPlan,
            icon: Eye,
            onSelect: handleOpenAiModal,
        }] : []),
        {
            id: "add-subject",
            label: t.actionAddSubject,
            icon: Plus,
            onSelect: () => setOpenFormNewSubject(true),
        },
        {
            id: "toggle-focus-mode",
            label: showCalendar ? t.actionFocusMode : t.actionShowAgenda,
            icon: showCalendar ? Focus : LayoutGrid,
            onSelect: () => setShowCalendar(!showCalendar),
        },
        ...(historyDate !== null ? [{
            id: "history-back-to-today",
            label: t.actionBackToToday,
            icon: RotateCcw,
            onSelect: () => navigateToDay(null),
        }] : []),
        ...(previousDay(historyDate, historyBounds) !== undefined ? [{
            id: "history-previous-day",
            label: t.actionPreviousDay,
            icon: ChevronLeft,
            onSelect: () => {
                const day = previousDay(historyDate, historyBounds);
                if (day !== undefined) navigateToDay(day);
            },
        }] : []),
        ...(historyBounds?.firstDate ? [{
            id: "history-go-to-date",
            label: t.actionGoToDate,
            icon: CalendarDays,
            // After the palette closes, so the picker isn't dismissed with it.
            onSelect: () => { setTimeout(() => setHistoryPickerOpen(true), 0); },
        }] : []),
        {
            id: "show-tour",
            label: t.actionShowTour,
            icon: HelpCircle,
            onSelect: () => setShowOnboarding(true),
        },
        ...(hasMcp ? [{
            id: "connect-ai",
            label: t.actionConnectAi,
            icon: Plug,
            keywords: ["mcp", "claude", "chatgpt", "gemini", "ia", "ai"],
            onSelect: () => setIsConnectAiOpen(true),
        }] : []),
        {
            id: "send-feedback",
            label: t.actionSendFeedback,
            icon: MessageSquarePlus,
            onSelect: () => setShowFeedbackModal(true),
        },
    ];

    return {
        t,
        loading,
        error,
        clearError: () => setError(null),
        subjects,
        filteredSubjects,
        displaySubjects,
        archivedSubjects,
        subjectStats,
        totalPending,
        totalPendingOverdue,
        celebrationTrigger,
        refreshData,
        getGreeting,
        // Profile
        username,
        alias,
        setAlias,
        userEmail,
        hasPassword,
        isAdmin,
        // What is on screen
        sidebarOpen,
        setSidebarOpen,
        mobileSidebarOpen,
        setMobileSidebarOpen,
        mobileView,
        setMobileView,
        showCalendar,
        setShowCalendar,
        showTrash,
        setShowTrash,
        showRoutines,
        setShowRoutines,
        focusTipDismissed,
        handleDismissFocusTip,
        // Search and sorting
        searchQuery,
        setSearchQuery,
        searchInputRef,
        sortByPriority,
        sortByDeadline,
        handleToggleSortByPriority,
        handleToggleSortByDeadline,
        // Day history
        historyBounds,
        historyDate,
        todayDate,
        navigateToDay,
        historyPickerOpen,
        setHistoryPickerOpen,
        // Tasks panel gestures
        tasksScrollRef,
        pullDistance,
        pullCommitPx: PULL_COMMIT_PX,
        isPulling,
        isRefreshingTasks,
        handleTasksPanelTouchStart,
        handleTasksPanelTouchMove,
        handleTasksPanelTouchEnd,
        // Bulk selection
        selectionMode,
        setSelectionMode,
        selectedTaskKeys,
        exitSelectionMode,
        handleToggleSelectTask,
        handleLongPressSelectTask,
        handleEditSelectedTask,
        handleBulkComplete,
        handleBulkDelete,
        subjectSelectionMode,
        selectedSubjectIds,
        exitSubjectSelectionMode,
        handleToggleSelectSubject,
        handleLongPressSelectSubject,
        handleEditSelectedSubject,
        handleBulkArchiveSubjects,
        handleBulkDeleteSubjects,
        // Subjects
        archivedPopoverOpen,
        setArchivedPopoverOpen,
        addingSubjects,
        deletingSubjects,
        openFormNewSubject,
        setOpenFormNewSubject,
        newSubject,
        handleChangeSubject,
        handleSubmitSubject,
        openFormUpdateSubject,
        setOpenFormUpdateSubject,
        updatedSubject,
        setUpdatedSubject,
        handleChangeUpdateSubject,
        handleUpdateSubject,
        handleArchiveSubject,
        handleDeleteSubject,
        // Tasks
        addingTasks,
        deletingTasks,
        openFormSubjectId,
        setOpenFormSubjectId,
        newTask,
        handleChangeTask,
        handleChangeNewTaskRecurrence,
        handleSubmitTask,
        openFormSubjectIdTaskId,
        setOpenFormSubjectIdTaskId,
        updatedTask,
        setUpdatedTask,
        handleChangeUpdateTask,
        handleUpdateTask,
        handleToggleTask,
        handleDeleteTask,
        handleCalendarCreateTask,
        handleCalendarUpdateTask,
        handleCalendarDeleteTask,
        // SmartCheck and notifications
        isAiModalOpen,
        setIsAiModalOpen,
        aiPlanData,
        isAiLoading,
        aiNotificationReady,
        setAiNotificationReady,
        handleGenerateAiPlan,
        loadTodaysPlan,
        handleOpenAiModal,
        feedbackReplies,
        setFeedbackReplies,
        // Settings and the other dialogs
        isSettingsOpen,
        setIsSettingsOpen,
        handleDeleteAccount,
        remindersEnabled,
        handleToggleReminders,
        taskFeedbackEnabled,
        handleToggleTaskFeedback,
        showTasksInCalendar,
        handleToggleShowTasksInCalendar,
        heatmapEnabled,
        handleToggleHeatmap,
        hasMcp,
        isConnectAiOpen,
        setIsConnectAiOpen,
        handleOpenConnectAi,
        handleOpenSettingsFromConnectAi,
        showFeedbackModal,
        setShowFeedbackModal,
        handleOpenFeedback,
        showChangePasswordModal,
        setShowChangePasswordModal,
        handleOpenChangePassword,
        showEditAliasModal,
        setShowEditAliasModal,
        handleOpenEditAlias,
        showNotesModal,
        setShowNotesModal,
        showOnboarding,
        handleCloseOnboarding,
        // Command palette
        paletteOpen,
        setPaletteOpen,
        paletteActions,
        handleSelectTaskFromPalette,
        handleSelectSubjectFromPalette,
    };
};

export type Dashboard = ReturnType<typeof useDashboard>;
