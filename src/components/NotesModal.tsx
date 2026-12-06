import { useEffect, useState } from "react";
import { X, StickyNote, Plus, Trash2, Loader2 } from "lucide-react";
import { toast } from "react-hot-toast";
import { useLanguage } from "../context/LanguageContext";
import { useConfirm } from "../context/ConfirmContext";
import { ModalOverlay } from "./ModalOverlay";
import { createNote, deleteNote, getNotes, updateNote } from "../api/noteApi";
import type { NoteResponse } from "../types";
import { useSwipeToDismiss } from "../hooks/useSwipeToDismiss";

interface NotesModalProps {
    isOpen: boolean;
    onClose: () => void;
}

const translations = {
    es: {
        title: "Notas",
        subtitle: "Apunta lo que no quieras olvidar",
        close: "Cerrar",
        newNote: "Nueva nota",
        emptyTitle: "Aún no tienes notas",
        emptyDesc: "Escribe la primera: prioridades, ideas, lo que sea.",
        edited: "Editada",
        lblNote: "Nota",
        phNote: "Escribe aquí...",
        btnCancel: "Cancelar",
        btnSave: "Guardar",
        deleteNote: "Borrar nota",
        confirmDeleteTitle: "¿Borrar nota?",
        confirmDeleteMessage: "La nota se borrará para siempre.",
        confirmDeleteLabel: "Borrar",
        errLoad: "No se pudieron cargar las notas.",
        errSave: "No se pudo guardar la nota. Inténtalo de nuevo.",
        errDelete: "No se pudo borrar la nota.",
        successSave: "Nota guardada",
        successDelete: "Nota borrada"
    },
    en: {
        title: "Notes",
        subtitle: "Jot down what you don't want to forget",
        close: "Close",
        newNote: "New note",
        emptyTitle: "No notes yet",
        emptyDesc: "Write your first one: priorities, ideas, anything.",
        edited: "Edited",
        lblNote: "Note",
        phNote: "Write here...",
        btnCancel: "Cancel",
        btnSave: "Save",
        deleteNote: "Delete note",
        confirmDeleteTitle: "Delete note?",
        confirmDeleteMessage: "The note will be deleted for good.",
        confirmDeleteLabel: "Delete",
        errLoad: "Couldn't load your notes.",
        errSave: "Couldn't save the note. Please try again.",
        errDelete: "Couldn't delete the note.",
        successSave: "Note saved",
        successDelete: "Note deleted"
    }
};

// Matches the backend's Note.MAX_CONTENT_LENGTH.
const NOTE_MAX_LENGTH = 5000;

// null id = a new note that hasn't been saved yet.
type Editing = { id: number | null; content: string };

const firstLine = (content: string) => content.split("\n").find(line => line.trim())?.trim() ?? content;

export const NotesModal = ({ isOpen, onClose }: NotesModalProps) => {
    const { language } = useLanguage();
    const t = translations[language as keyof typeof translations];
    const locale = language === "es" ? "es-ES" : "en-US";
    const confirm = useConfirm();

    // null = still loading.
    const [notes, setNotes] = useState<NoteResponse[] | null>(null);
    const [editing, setEditing] = useState<Editing | null>(null);
    const [saving, setSaving] = useState(false);

    // Every open starts from a fresh list on the list screen. Render-phase
    // comparison rather than a setState inside an effect (see the
    // react-hooks lint note in CLAUDE.md, Confetti/ModalOverlay pattern).
    const [wasOpen, setWasOpen] = useState(isOpen);
    if (isOpen !== wasOpen) {
        setWasOpen(isOpen);
        if (isOpen) {
            setNotes(null);
            setEditing(null);
        }
    }

    const errLoad = t.errLoad;
    useEffect(() => {
        if (!isOpen) return;
        let cancelled = false;
        getNotes()
            .then(data => { if (!cancelled) setNotes(data); })
            .catch(error => {
                if (cancelled) return;
                console.error("Error loading notes:", error);
                setNotes([]);
                toast.error(errLoad);
            });
        return () => { cancelled = true; };
    }, [isOpen, errLoad]);

    const handleClose = () => {
        if (saving) return;
        onClose();
    };

    const handleSave = async () => {
        if (!editing || saving) return;
        const content = editing.content.trim();
        if (!content) return;
        setSaving(true);
        try {
            const saved = editing.id === null
                ? await createNote({ content })
                : await updateNote(editing.id, { content });
            // Saved notes are the most recently updated, so they go first.
            setNotes(prev => [saved, ...(prev ?? []).filter(note => note.id !== saved.id)]);
            setEditing(null);
            toast.success(t.successSave);
        } catch (error) {
            console.error("Error saving note:", error);
            toast.error(t.errSave);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (note: NoteResponse) => {
        const ok = await confirm({
            title: t.confirmDeleteTitle,
            message: t.confirmDeleteMessage,
            confirmLabel: t.confirmDeleteLabel,
            cancelLabel: t.btnCancel
        });
        if (!ok) return;
        try {
            await deleteNote(note.id);
            setNotes(prev => (prev ?? []).filter(n => n.id !== note.id));
            toast.success(t.successDelete);
        } catch (error) {
            console.error("Error deleting note:", error);
            toast.error(t.errDelete);
        }
    };

    const formatEdited = (iso: string) =>
        new Date(iso).toLocaleString(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

    const { sheetRef, handlers: swipeHandlers } = useSwipeToDismiss(handleClose);

    const fieldClass = "w-full bg-gray-50 dark:bg-gray-800/60 border border-transparent text-gray-800 dark:text-gray-100 rounded-xl p-3 text-sm placeholder:text-gray-500 dark:placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-red-300/70 dark:focus:ring-red-500/40 focus:bg-white dark:focus:bg-gray-900 focus:border-red-200 dark:focus:border-red-900/50 transition-all duration-200 resize-none";

    return (
        <ModalOverlay isOpen={isOpen} onClose={handleClose}>
            {(isVisible) => (
                <div ref={sheetRef} className={`bg-white dark:bg-gray-900 rounded-t-3xl sm:rounded-3xl shadow-2xl w-full max-w-md max-h-[85vh] overflow-hidden flex flex-col border border-transparent dark:border-gray-800 pb-[env(safe-area-inset-bottom)] sm:pb-0 transition-all duration-200 ${isVisible ? "opacity-100 translate-y-0 sm:scale-100" : "opacity-0 translate-y-full sm:translate-y-0 sm:scale-95"}`}>
                    <div {...swipeHandlers} className="sm:hidden flex justify-center pt-2.5 pb-1.5 shrink-0 touch-none" aria-hidden="true">
                        <span className="w-9 h-1.5 rounded-full bg-gray-300 dark:bg-gray-700" />
                    </div>
                    <div className="flex items-start gap-3 p-5 sm:p-6 border-b border-gray-100 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-800/40 shrink-0 transition-colors duration-300">
                        <div className="shrink-0 w-10 h-10 rounded-2xl flex items-center justify-center bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400">
                            <StickyNote size={20} />
                        </div>
                        <div className="flex-1 min-w-0 pt-0.5">
                            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 tracking-tight">{t.title}</h2>
                            <p className="text-xs text-gray-500 dark:text-gray-500 mt-0.5">{t.subtitle}</p>
                        </div>
                        <button onClick={handleClose} aria-label={t.close} title={t.close} className="hidden sm:block shrink-0 p-2 -mr-1 -mt-1 text-gray-500 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 active:scale-90 rounded-xl transition-all duration-200">
                            <X size={20} />
                        </button>
                    </div>

                    {editing ? (
                        <div className="p-5 sm:p-6 flex flex-col gap-4">
                            <label className="flex flex-col gap-1.5">
                                <span className="flex items-center justify-between text-[11px] font-bold text-gray-500 dark:text-gray-500 uppercase tracking-wider px-0.5">
                                    {t.lblNote}
                                    <span className="normal-case font-medium text-gray-300 dark:text-gray-600">{editing.content.length}/{NOTE_MAX_LENGTH}</span>
                                </span>
                                <textarea
                                    value={editing.content}
                                    onChange={(e) => setEditing({ ...editing, content: e.target.value.slice(0, NOTE_MAX_LENGTH) })}
                                    placeholder={t.phNote}
                                    rows={8}
                                    autoFocus
                                    className={fieldClass}
                                />
                            </label>
                            <div className="flex items-center justify-end gap-2">
                                <button type="button" onClick={() => setEditing(null)} disabled={saving} className="px-4 py-2 text-xs font-bold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 active:scale-95 rounded-xl transition-all duration-200 disabled:opacity-50">
                                    {t.btnCancel}
                                </button>
                                <button
                                    type="button"
                                    onClick={handleSave}
                                    disabled={saving || !editing.content.trim()}
                                    className="flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 dark:hover:bg-red-500 hover:shadow-lg hover:shadow-red-600/20 active:scale-95 rounded-xl shadow-sm transition-all duration-200 disabled:opacity-50 disabled:pointer-events-none"
                                >
                                    {saving && <Loader2 size={14} className="animate-spin" />}
                                    {t.btnSave}
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="p-5 sm:p-6 flex flex-col gap-3 min-h-0">
                            <button
                                type="button"
                                onClick={() => setEditing({ id: null, content: "" })}
                                className="flex items-center justify-center gap-2 w-full py-2.5 text-sm font-semibold text-gray-500 dark:text-gray-400 border-2 border-dashed border-gray-200 dark:border-gray-700 hover:border-red-400 dark:hover:border-red-500 hover:text-red-600 dark:hover:text-red-400 rounded-xl transition-all shrink-0"
                            >
                                <Plus size={16} /> {t.newNote}
                            </button>

                            {notes === null ? (
                                <div className="flex flex-col gap-2 animate-pulse" aria-hidden="true">
                                    {[0, 1, 2].map(i => <div key={i} className="h-14 rounded-xl bg-gray-100 dark:bg-gray-800" />)}
                                </div>
                            ) : notes.length === 0 ? (
                                <div className="text-center py-8 px-4">
                                    <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">{t.emptyTitle}</p>
                                    <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">{t.emptyDesc}</p>
                                </div>
                            ) : (
                                <ul className="flex flex-col gap-2 overflow-y-auto min-h-0">
                                    {notes.map(note => (
                                        <li key={note.id} className="group flex items-center gap-1 rounded-xl bg-gray-50 dark:bg-gray-800/60 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
                                            <button
                                                type="button"
                                                onClick={() => setEditing({ id: note.id, content: note.content })}
                                                className="flex-1 min-w-0 text-left px-3 py-2.5"
                                            >
                                                <span className="block truncate text-sm font-medium text-gray-800 dark:text-gray-100">{firstLine(note.content)}</span>
                                                <span className="block text-[11px] text-gray-500 dark:text-gray-500 mt-0.5">{t.edited} {formatEdited(note.updatedAt)}</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(note)}
                                                aria-label={t.deleteNote}
                                                title={t.deleteNote}
                                                className="shrink-0 p-2 mr-1 text-gray-400 dark:text-gray-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    )}
                </div>
            )}
        </ModalOverlay>
    );
};
