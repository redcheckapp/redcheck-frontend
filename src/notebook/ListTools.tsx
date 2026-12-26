import { Archive, Check, Pencil, Search, Trash2, X, type LucideIcon } from "lucide-react";
import { ArchivedSubjectsPopover } from "../components/ArchivedSubjectsPopover";
import type { Dashboard } from "../hooks/useDashboard";
import type { ListOrder } from "./OrderTabs";
import { field, floating, iconButton, primaryButton, quietButton, QUIET } from "./styles";

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform ?? navigator.userAgent);

export const SearchBox = ({ dashboard }: { dashboard: Dashboard }) => {
    const { t, searchInputRef, searchQuery, setSearchQuery, setPaletteOpen } = dashboard;
    return (
        <div className="relative">
            <Search size={16} aria-hidden="true" className={`absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${QUIET}`} />
            <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                aria-label={t.searchPlaceholder}
                className={`${field} pl-9! pr-16! placeholder:text-mesa/64 dark:placeholder:text-papel/64`}
            />
            <div className="absolute right-1 inset-y-0 flex items-center">
                {searchQuery ? (
                    <button type="button" onClick={() => setSearchQuery("")} title={t.searchClear} aria-label={t.searchClear} className={iconButton}>
                        <X size={16} />
                    </button>
                ) : (
                    <button type="button" onClick={() => setPaletteOpen(true)} title={t.palettePlaceholder} className={`hidden md:block px-2 text-xs ${QUIET}`}>
                        {isMac ? "Cmd" : "Ctrl"} K
                    </button>
                )}
            </div>
        </div>
    );
};

const ToolButton = ({ icon: Icon, label, onClick, disabled, main }: { icon: LucideIcon; label: string; onClick: () => void; disabled?: boolean; main?: boolean }) => (
    <button type="button" onClick={onClick} disabled={disabled} title={label} aria-label={label} className={`${main ? primaryButton : quietButton} max-md:min-w-11 px-2.5!`}>
        <Icon size={16} />
    </button>
);

// Sorting, selecting and archived subjects; while selecting, what to do with
// the selection. That one sticks, so it is at hand anywhere in the list.
export const ListTools = ({ dashboard: d, order }: { dashboard: Dashboard; order: ListOrder }) => {
    const { t } = d;

    if (d.subjectSelectionMode || d.selectionMode) {
        const subjects = d.subjectSelectionMode;
        const count = subjects ? d.selectedSubjectIds.size : d.selectedTaskKeys.size;
        const label = subjects
            ? (count === 1 ? t.subjectsSelectedOne : `${count} ${t.subjectsSelectedMany}`)
            : (count === 1 ? t.tasksSelectedOne : `${count} ${t.tasksSelectedMany}`);
        return (
            <div role="toolbar" aria-label={label} className={`sticky top-2 z-20 flex items-center gap-1 p-1 pl-3 ${floating}`}>
                <span className="flex-1 min-w-0 truncate text-sm font-semibold">{label}</span>
                <ToolButton icon={X} label={t.cancelSelection} onClick={subjects ? d.exitSubjectSelectionMode : d.exitSelectionMode} />
                {count === 1 && <ToolButton icon={Pencil} label={t.bulkEdit} onClick={subjects ? d.handleEditSelectedSubject : d.handleEditSelectedTask} />}
                {subjects
                    ? <ToolButton icon={Archive} label={t.bulkArchive} onClick={d.handleBulkArchiveSubjects} disabled={count === 0} />
                    : <ToolButton icon={Check} label={t.bulkComplete} onClick={d.handleBulkComplete} disabled={count === 0} />}
                <ToolButton icon={Trash2} label={t.bulkDelete} onClick={subjects ? d.handleBulkDeleteSubjects : d.handleBulkDelete} disabled={count === 0} main />
            </div>
        );
    }

    const toggle = (isOn: boolean) => `min-h-11 md:min-h-8 text-sm transition-colors ${
        isOn ? "font-semibold underline underline-offset-4 decoration-2" : `${QUIET} hover:text-mesa dark:hover:text-papel`
    }`;
    return (
        <div className="flex flex-wrap items-center gap-x-4">
            {order === "subject" && (
                <>
                    <button type="button" onClick={d.handleToggleSortByDeadline} aria-pressed={d.sortByDeadline} title={t.ttSortByDeadline} className={toggle(d.sortByDeadline)}>{t.sortByDeadline}</button>
                    <button type="button" onClick={d.handleToggleSortByPriority} aria-pressed={d.sortByPriority} title={t.ttSortByPriority} className={toggle(d.sortByPriority)}>{t.sortByPriority}</button>
                </>
            )}
            {/* On phones, holding a task does this. */}
            <button type="button" onClick={() => { d.exitSubjectSelectionMode(); d.setSelectionMode(true); }} className={`hidden md:block ${toggle(false)}`}>{t.selectTasks}</button>
            {order === "subject" && d.archivedSubjects.length > 0 && (
                <div className="relative">
                    <button type="button" onClick={() => d.setArchivedPopoverOpen(open => !open)} aria-expanded={d.archivedPopoverOpen} className={toggle(false)}>
                        {d.archivedSubjects.length} {d.archivedSubjects.length === 1 ? t.archivedTrigger : t.archivedTriggerPlural}
                    </button>
                    {d.archivedPopoverOpen && (
                        <div className="absolute right-0 top-full w-72 z-30">
                            <ArchivedSubjectsPopover subjects={d.archivedSubjects} onRestore={d.handleArchiveSubject} onClose={() => d.setArchivedPopoverOpen(false)} />
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
