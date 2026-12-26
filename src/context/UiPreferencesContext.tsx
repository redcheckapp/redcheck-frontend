import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { toast } from "react-hot-toast";
import { updateUiPreferences } from "../api/userApi";
import type { UiLayout, UiStyle, UserResponse } from "../types";
import { getSharedCookie, setSharedCookie } from "../utils/cookies";
import { useLanguage } from "./LanguageContext";

// What an account that never chose gets. Stays LEGACY until the new interface
// is released (specs/notebook-base.md, part 3).
export const DEFAULT_UI_STYLE: UiStyle = "LEGACY";
const DEFAULT_UI_LAYOUT: UiLayout = "NOTEBOOK";

const STYLE_KEY = "rc_ui_style";
const LAYOUT_KEY = "rc_ui_layout";

// Shared accounts, so a choice made in one is never saved for everybody.
const DEMO_EMAILS = ["demo-es@redcheck.com", "demo-en@redcheck.com"];

const translations = {
    es: { saveError: "No se pudo guardar el cambio. Inténtalo de nuevo." },
    en: { saveError: "Could not save the change. Please try again." },
};

type ProfilePreferences = Pick<UserResponse, "email" | "uiStyle" | "uiLayout">;

interface UiPreferencesContextType {
    uiStyle: UiStyle;
    setUiStyle: (style: UiStyle) => void;
    uiLayout: UiLayout;
    setUiLayout: (layout: UiLayout) => void;
    // Called when the profile loads; from then on the account decides.
    syncWithProfile: (profile: ProfilePreferences) => void;
}

const UiPreferencesContext = createContext<UiPreferencesContextType | undefined>(undefined);

const isUiStyle = (v: unknown): v is UiStyle => v === "NEW" || v === "LEGACY";
const isUiLayout = (v: unknown): v is UiLayout => v === "NOTEBOOK" || v === "CLASSIC";

const readStored = <T extends string>(key: string, isValid: (v: unknown) => v is T, fallback: T): T => {
    const cookieValue = getSharedCookie(key);
    if (isValid(cookieValue)) return cookieValue;
    const storedValue = localStorage.getItem(key);
    return isValid(storedValue) ? storedValue : fallback;
};

const store = (key: string, value: string) => {
    localStorage.setItem(key, value);
    setSharedCookie(key, value);
};

// The browser copy only lets the dashboard paint the right interface before
// the profile arrives. For a demo account it is all there is.
export const UiPreferencesProvider = ({ children }: { children: React.ReactNode }) => {
    const { language } = useLanguage();
    const [uiStyle, setUiStyleState] = useState<UiStyle>(() => readStored(STYLE_KEY, isUiStyle, DEFAULT_UI_STYLE));
    const [uiLayout, setUiLayoutState] = useState<UiLayout>(() => readStored(LAYOUT_KEY, isUiLayout, DEFAULT_UI_LAYOUT));
    // Off until a profile that isn't a demo one loads.
    const savesToAccountRef = useRef(false);

    useEffect(() => store(STYLE_KEY, uiStyle), [uiStyle]);
    useEffect(() => store(LAYOUT_KEY, uiLayout), [uiLayout]);

    const syncWithProfile = useCallback((profile: ProfilePreferences) => {
        const isDemo = DEMO_EMAILS.includes(profile.email);
        savesToAccountRef.current = !isDemo;
        if (isDemo) return;
        setUiStyleState(isUiStyle(profile.uiStyle) ? profile.uiStyle : DEFAULT_UI_STYLE);
        setUiLayoutState(isUiLayout(profile.uiLayout) ? profile.uiLayout : DEFAULT_UI_LAYOUT);
    }, []);

    const saveToAccount = (preferences: { uiStyle?: UiStyle; uiLayout?: UiLayout }, undo: () => void) => {
        if (!savesToAccountRef.current) return;
        updateUiPreferences(preferences).catch(() => {
            undo();
            toast.error(translations[language].saveError);
        });
    };

    // The undo leaves the value alone if it changed again in the meantime.
    const setUiStyle = (next: UiStyle) => {
        if (next === uiStyle) return;
        setUiStyleState(next);
        saveToAccount({ uiStyle: next }, () => setUiStyleState(current => (current === next ? uiStyle : current)));
    };

    const setUiLayout = (next: UiLayout) => {
        if (next === uiLayout) return;
        setUiLayoutState(next);
        saveToAccount({ uiLayout: next }, () => setUiLayoutState(current => (current === next ? uiLayout : current)));
    };

    return (
        <UiPreferencesContext.Provider value={{ uiStyle, setUiStyle, uiLayout, setUiLayout, syncWithProfile }}>
            {children}
        </UiPreferencesContext.Provider>
    );
};

// eslint-disable-next-line react-refresh/only-export-components -- hook lives alongside its provider by design
export const useUiPreferences = () => {
    const context = useContext(UiPreferencesContext);
    if (context === undefined) {
        throw new Error("useUiPreferences must be used within a UiPreferencesProvider");
    }
    return context;
};
