import { useEffect, useRef } from "react";
import { useGoogleOAuth, type CredentialResponse } from "@react-oauth/google";

type ButtonLocale = "es" | "en";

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
        theme: "filled_black";
        locale: ButtonLocale;
    }): void;
}

const getGsi = () => (window as Window & { google?: { accounts?: { id?: GsiId } } }).google?.accounts?.id;

// Fits the login card on a 320px-wide phone. Keep in sync with the
// w-[280px] box below.
const BUTTON_WIDTH = 280;

const LOCALES: ButtonLocale[] = ["es", "en"];

interface GoogleSignInButtonProps {
    language: ButtonLocale;
    onSuccess: (response: CredentialResponse) => void;
    onError: () => void;
}

// Every re-render of Google's button swaps its iframe for a freshly loaded
// one, which shows as a bounce. So each language is rendered once, both
// stacked in the same box, and a language change only switches which one is
// visible. One theme for both app themes: Google draws a smaller G in
// filled_black (inside a white circle) than in outline, so switching themes
// made the logo change size. Must sit inside GoogleOAuthProvider, which
// loads Google's script.
export const GoogleSignInButton = ({ language, onSuccess, onError }: GoogleSignInButtonProps) => {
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

        LOCALES.forEach((locale, i) => {
            const container = containers.current[i];
            if (!container) return;
            gsi.renderButton(container, {
                type: "standard",
                size: "large",
                text: "continue_with",
                shape: "pill",
                width: BUTTON_WIDTH,
                theme: "filled_black",
                locale,
            });
        });
    }, [scriptLoadedSuccessfully, clientId]);

    return (
        <div className="relative mx-auto w-[280px] h-10" data-testid="google-button-box">
            {LOCALES.map((locale, i) => {
                const active = locale === language;
                return (
                    <div
                        key={locale}
                        ref={(el) => { containers.current[i] = el; }}
                        data-testid={`google-button-${locale}`}
                        aria-hidden={!active}
                        inert={!active}
                        className={`absolute inset-0 ${active ? "visible" : "invisible"}`}
                    />
                );
            })}
        </div>
    );
};
