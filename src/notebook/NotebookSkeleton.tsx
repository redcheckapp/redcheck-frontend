import { useNewUiClass } from "../hooks/useNewUiClass";
import { RULE } from "./styles";

const bar = "bg-mesa/8 dark:bg-papel/10";

// The planning layout, empty, so nothing jumps when the data arrives.
export const SkeletonPage = () => (
    <div data-testid="notebook-skeleton" aria-busy="true" className="h-dvh flex bg-papel dark:bg-mesa">
        <div className={`max-md:hidden w-16 xl:w-[200px] shrink-0 border-r ${RULE} bg-tinte dark:bg-carpeta`} />
        <div className="max-md:hidden flex-1 p-3 animate-pulse">
            <div className={`h-8 w-48 ${bar}`} />
            <div className={`mt-4 h-[calc(100%-3rem)] border ${RULE}`} />
        </div>
        <div className={`w-full md:w-80 lg:w-[360px] xl:w-[420px] shrink-0 md:border-l ${RULE} p-4 flex flex-col gap-4 animate-pulse`}>
            {[60, 100, 80, 90, 70, 85].map((width, i) => <div key={i} style={{ width: `${width}%` }} className={`h-6 ${bar}`} />)}
        </div>
    </div>
);

// While the interface itself downloads, before anything else sets the class.
export const NotebookSkeleton = () => {
    useNewUiClass();
    return <SkeletonPage />;
};
