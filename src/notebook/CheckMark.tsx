import { useCheckboxStyle } from "../context/CheckboxStyleContext";
import { CHECKBOX_ICON_COMPONENTS } from "../utils/checkboxIcons";
import { checkboxShapeClass } from "../utils/checkboxShapes";

// The picture of a checkbox, with the person's shape and icon. Green is done
// and the text color is selected.
export const CheckMark = ({ checked, tone, small = false }: { checked: boolean; tone: "done" | "selected"; small?: boolean }) => {
    const { checkboxStyle, checkboxIcon } = useCheckboxStyle();
    const Glyph = CHECKBOX_ICON_COMPONENTS[checkboxIcon];
    const filled = tone === "done"
        ? "bg-hecho border-hecho text-mesa"
        : "bg-mesa border-mesa text-papel dark:bg-papel dark:border-papel dark:text-mesa";

    return (
        <span
            aria-hidden="true"
            data-testid="check-mark"
            className={`flex items-center justify-center shrink-0 border-2 transition-colors ${small ? "w-4 h-4" : "w-[22px] h-[22px]"} ${checkboxShapeClass(checkboxStyle)} ${
                checked ? filled : "border-mesa/48 dark:border-papel/48"
            }`}
        >
            {checked && <Glyph size={small ? 9 : 13} strokeWidth={3} />}
        </span>
    );
};
