import { useEffect, useRef } from "react";
import { useGoogleOAuth, type CredentialResponse } from "@react-oauth/google";

type ButtonLocale = "es" | "en";
type ButtonTheme = "outline" | "filled_black";

// The slice of Google Identity Services this component uses.
interface GsiId {
    initialize(config: {
        client_id: string;
        callback: (response: { credential?: string }) => void;
    }): void;
    renderButton(parent: HTMLElement, options: {
        type: "standard";
        size: "large";
        text: "continue_with";
        shape: "pill";
        width: number;
        theme: ButtonTheme;
        locale: ButtonLocale;
    }): void;
}

const getGsi = () => (window as Window & { google?: { accounts?: { id?: GsiId } } }).google?.accounts?.id;

// Fits the login card on a 320px-wide phone. Keep in sync with the
// w-[280px] box below.
const BUTTON_WIDTH = 280;

const VARIANTS: { locale: ButtonLocale; theme: ButtonTheme }[] = [
    { locale: "es", theme: "outline" },
    { locale: "es", theme: "filled_black" },
    { locale: "en", theme: "outline" },
    { locale: "en", theme: "filled_black" },
];

interface GoogleSignInButtonProps {
    language: ButtonLocale;
    dark: boolean;
    onSuccess: (response: CredentialResponse) => void;
    onError: () => void;
}

// Every re-render of Google's button swaps its iframe for a freshly loaded
// one, which shows as a bounce. So each language/theme variant is rendered
// once, all four stacked in the same box, and a theme or language change
// only switches which one is visible. Must sit inside GoogleOAuthProvider,
// which loads Google's script.
export const GoogleSignInButton = ({ language, dark, onSuccess, onError }: GoogleSignInButtonProps) => {
    const { clientId, scriptLoadedSuccessfully } = useGoogleOAuth();
    const containers = useRef<(HTMLDivElement | null)[]>([]);

    // The callback is registered once, so it reads the latest props here.
    const onSuccessRef = useRef(onSuccess);
    const onErrorRef = useRef(onError);
    useEffect(() => {
        onSuccessRef.current = onSuccess;
        onErrorRef.current = onError;
    });

    useEffect(() => {
        if (!scriptLoadedSuccessfully) return;
        const gsi = getGsi();
        if (!gsi) return;

        gsi.initialize({
            client_id: clientId,
            callback: (response) => {
                if (!response.credential) {
                    onErrorRef.current();
                    return;
                }
                onSuccessRef.current({ credential: response.credential, clientId });
            },
        });

        VARIANTS.forEach(({ locale, theme }, i) => {
            const container = containers.current[i];
            if (!container) return;
            gsi.renderButton(container, {
                type: "standard",
                size: "large",
                text: "continue_with",
                shape: "pill",
                width: BUTTON_WIDTH,
                theme,
                locale,
            });
        });
    }, [scriptLoadedSuccessfully, clientId]);

    const activeTheme: ButtonTheme = dark ? "filled_black" : "outline";

    return (
        <div className="relative mx-auto w-[280px] h-10" data-testid="google-button-box">
            {VARIANTS.map(({ locale, theme }, i) => {
                const active = locale === language && theme === activeTheme;
                return (
                    <div
                        key={`${locale}-${theme}`}
                        ref={(el) => { containers.current[i] = el; }}
                        data-testid={`google-button-${locale}-${theme}`}
                        aria-hidden={!active}
                        inert={!active}
                        className={`absolute inset-0 ${active ? "visible" : "invisible"}`}
                    />
                );
            })}
        </div>
    );
};
