import { useLayoutEffect } from "react";

// Marks the page as the new interface while the component that calls this is
// mounted. index.css hangs the new font and root size on the class, so Legacy
// and the other pages never see them. A layout effect, so nothing is painted
// with the wrong size first.
export const useNewUiClass = () => {
    useLayoutEffect(() => {
        document.documentElement.classList.add("ui-new");
        return () => document.documentElement.classList.remove("ui-new");
    }, []);
};
