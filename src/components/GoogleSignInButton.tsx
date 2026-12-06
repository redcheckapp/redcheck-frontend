import { useEffect, useRef } from "react";
import { useGoogleOAuth, type CredentialResponse } from "@react-oauth/google";

// The slice of Google Identity Services this component uses.
interface GsiId {
    initialize(config: {
        client_id: string;
        callback: (response: { credential?: string }) => void;
    }): void;
    renderButton(parent: HTMLElement, options: {
        type: "standard";
        size: "large";
        shape: "pill";
        width: number;
    }): void;
}

const getGsi = () => (window as Window & { google?: { accounts?: { id?: GsiId } } }).google?.accounts?.id;

// Fits the login card on a 320px-wide phone. Keep in sync with the
// w-[280px] box below.
const BUTTON_WIDTH = 280;

const LABELS = {
    es: "Continuar con Google",
    en: "Continue with Google",
};

const GoogleG = () => (
    <svg viewBox="0 0 48 48" className="w-[18px] h-[18px]" aria-hidden="true">
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
);

interface GoogleSignInButtonProps {
    language: "es" | "en";
    dark: boolean;
    onSuccess: (response: CredentialResponse) => void;
    onError: () => void;
}

// No Google button style has the G in its white circle on a light
// background, so what users see is our own button, and Google's real one
// sits on top of it, fully transparent, to take the click. Google's button
// is rendered once and never again: any re-render reloads its iframe, which
// showed as a bounce. Must sit inside GoogleOAuthProvider, which loads
// Google's script.
export const GoogleSignInButton = ({ language, dark, onSuccess, onError }: GoogleSignInButtonProps) => {
    const { clientId, scriptLoadedSuccessfully } = useGoogleOAuth();
    const googleLayer = useRef<HTMLDivElement>(null);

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
        if (!gsi || !googleLayer.current) return;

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

        gsi.renderButton(googleLayer.current, {
            type: "standard",
            size: "large",
            shape: "pill",
            width: BUTTON_WIDTH,
        });
    }, [scriptLoadedSuccessfully, clientId]);

    const look = dark
        ? "bg-[#131314] border-[#8E918F] text-[#E3E3E3] group-hover:bg-[#2A2A2C]"
        : "bg-[#F2F2F2] border-transparent text-[#1F1F1F] group-hover:bg-[#E6E6E6]";

    return (
        <div className="group relative mx-auto w-[280px] h-10" data-testid="google-button-box">
            <div
                aria-hidden="true"
                data-testid="google-button-look"
                className={`absolute inset-0 flex items-center rounded-full border pl-1 pr-4 transition-colors duration-200 group-focus-within:ring-2 group-focus-within:ring-[#4285F4] ${look}`}
            >
                <span data-testid="google-button-logo" className="flex items-center justify-center w-8 h-8 rounded-full bg-white shrink-0">
                    <GoogleG />
                </span>
                <span className="flex-1 text-center text-sm font-medium">{LABELS[language]}</span>
            </div>
            <div ref={googleLayer} data-testid="google-button-real" className="absolute inset-0 z-10 opacity-0" />
        </div>
    );
};
