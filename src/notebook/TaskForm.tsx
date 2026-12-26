import { useId, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { RecurrenceFieldset } from "../components/RecurrenceFieldset";
import type { TaskPriority } from "../types";
import type { RecurrenceState } from "../utils/recurrenceUtils";
import { field, primaryButton, quietButton, RULE } from "./styles";
import { useText } from "./text";

const Field = ({ id, label, children }: { id: string; label: string; children: ReactNode }) => (
    <div className="flex flex-col gap-1 min-w-0">
        <label htmlFor={id} className="text-sm font-semibold">{label}</label>
        {children}
    </div>
);

interface FormShellProps {
    heading: string;
    error: string | null;
    onSubmit: (e: FormEvent<HTMLFormElement>) => void;
    onCancel: () => void;
    children: ReactNode;
}

const FormShell = ({ heading, error, onSubmit, onCancel, children }: FormShellProps) => {
    const { t } = useText();
    return (
        <form onSubmit={onSubmit} aria-label={heading} className={`my-2 p-4 flex flex-col gap-4 rounded-[3px] border ${RULE} bg-tinte dark:bg-carpeta animate-slide-down`}>
            <h3 className="text-base font-semibold leading-6 break-words">{heading}</h3>
            {children}
            {error && <p role="alert" className="text-sm font-semibold border-l-4 border-boli pl-2">{error}</p>}
            <div className="flex justify-end gap-2">
                <button type="button" onClick={onCancel} className={quietButton}>{t.cancel}</button>
                <button type="submit" className={primaryButton}>{t.save}</button>
            </div>
        </form>
    );
};

interface TaskFormProps {
    heading: string;
    values: { title: string; description: string; deadline: string; priority: TaskPriority; recurrence?: RecurrenceState };
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void;
    // Only when creating; an existing task can't start repeating.
    onChangeRecurrence?: (next: RecurrenceState) => void;
    error: string | null;
    onSubmit: (e: FormEvent) => void;
    onCancel: () => void;
}

export const TaskForm = ({ heading, values, onChange, onChangeRecurrence, error, onSubmit, onCancel }: TaskFormProps) => {
    const id = useId();
    const { t, language, recurrence } = useText();
    const repeats = Boolean(values.recurrence && values.recurrence.recurrence !== "NONE");

    return (
        <FormShell heading={heading} error={error} onSubmit={onSubmit} onCancel={onCancel}>
            <Field id={`${id}-title`} label={t.title}>
                <input id={`${id}-title`} name="title" value={values.title} onChange={onChange} className={field} required autoFocus />
            </Field>
            <Field id={`${id}-description`} label={t.description}>
                <input id={`${id}-description`} name="description" value={values.description} onChange={onChange} className={field} />
            </Field>
            <Field id={`${id}-deadline`} label={t.deadline}>
                <input id={`${id}-deadline`} type="datetime-local" name="deadline" value={values.deadline} onChange={onChange} disabled={repeats} className={field} />
            </Field>
            {values.recurrence && onChangeRecurrence && (
                <RecurrenceFieldset value={values.recurrence} onChange={onChangeRecurrence} labels={recurrence} locale={language} />
            )}
            <Field id={`${id}-priority`} label={t.priority}>
                <select id={`${id}-priority`} name="priority" value={values.priority} onChange={onChange} className={field}>
                    <option value="LOW">{t.priorityLow}</option>
                    <option value="MEDIUM">{t.priorityMedium}</option>
                    <option value="HIGH">{t.priorityHigh}</option>
                </select>
            </Field>
        </FormShell>
    );
};

interface SubjectFormProps {
    heading: string;
    values: { name: string; description: string };
    onChange: (e: ChangeEvent<HTMLInputElement>) => void;
    error: string | null;
    onSubmit: (e: FormEvent<HTMLFormElement>) => void;
    onCancel: () => void;
}

export const SubjectForm = ({ heading, values, onChange, error, onSubmit, onCancel }: SubjectFormProps) => {
    const id = useId();
    const { t } = useText();
    return (
        <FormShell heading={heading} error={error} onSubmit={onSubmit} onCancel={onCancel}>
            <Field id={`${id}-name`} label={t.name}>
                <input id={`${id}-name`} name="name" value={values.name} onChange={onChange} className={field} required autoFocus />
            </Field>
            <Field id={`${id}-description`} label={t.description}>
                <input id={`${id}-description`} name="description" value={values.description} onChange={onChange} className={field} />
            </Field>
        </FormShell>
    );
};
