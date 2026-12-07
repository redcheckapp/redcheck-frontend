import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { register } from "../api/registerApi";
import { Check, Loader2 } from "lucide-react";
import { PageTransition } from "../components/PageTransition";
import { AuthFloatingNav } from "../components/AuthFloatingNav";
import { PasswordInput } from "../components/PasswordInput";
import { useLanguage } from "../context/LanguageContext"; // <-- We import the language context
import { REGISTER_RULES, registerErrorKind, registerFieldErrors, type RegisterField } from "../utils/registerErrors";

// --- Translation dictionary for the Register page ---
const translations = {
    es: {
        title: "Crear cuenta",
        username: "Nombre de usuario",
        email: "Correo electrónico",
        password: "Contraseña",
        termsText: "He leído y acepto la ",
        privacyLink: "Política de Privacidad",
        andText: " y los ",
        termsLink: "Términos de Servicio",
        submitBtn: "Crear cuenta",
        loading: "Cargando...",
        hasAccount: "¿Ya tienes una cuenta?",
        loginLink: "Inicia sesión aquí",
        legal: "Aviso Legal",
        privacy: "Política de Privacidad",
        errorEmailTaken: "Ya existe una cuenta con este correo electrónico.",
        errorUsernameTaken: "Este nombre de usuario ya está cogido. Prueba con otro.",
        errorTaken: "Ya existe una cuenta con ese correo o nombre de usuario.",
        errorUnavailable: "RedCheck no está disponible ahora mismo. Inténtalo de nuevo en un momento.",
        errorUnknown: "No se pudo crear la cuenta. Inténtalo de nuevo.",
        hintUsername: "De 3 a 30 letras, números, puntos, guiones o guiones bajos.",
        hintPassword: "Al menos 8 caracteres.",
        invalidUsername: "Usa de 3 a 30 letras, números, puntos, guiones o guiones bajos.",
        invalidEmail: "Introduce un correo electrónico válido.",
        invalidPassword: "Usa entre 8 y 72 caracteres.",
        tags: ["Agenda", "Inteligente", "Interactiva"],
        copyright: "© 2026 RedCheck. Desarrollado por Francisco Javier Molina Cuenca. Todos los derechos reservados."
    },
    en: {
        title: "Create account",
        username: "Username",
        email: "Email address",
        password: "Password",
        termsText: "I have read and accept the ",
        privacyLink: "Privacy Policy",
        andText: " and the ",
        termsLink: "Terms of Service",
        submitBtn: "Create account",
        loading: "Loading...",
        hasAccount: "Already have an account?",
        loginLink: "Log in here",
        legal: "Legal Notice",
        privacy: "Privacy Policy",
        errorEmailTaken: "An account with this email already exists.",
        errorUsernameTaken: "This username is taken. Try another one.",
        errorTaken: "An account with this email or username already exists.",
        errorUnavailable: "RedCheck isn't available right now. Try again in a moment.",
        errorUnknown: "Couldn't create the account. Try again.",
        hintUsername: "3 to 30 letters, numbers, dots, dashes or underscores.",
        hintPassword: "At least 8 characters.",
        invalidUsername: "Use 3 to 30 letters, numbers, dots, dashes or underscores.",
        invalidEmail: "Enter a valid email address.",
        invalidPassword: "Use 8 to 72 characters.",
        tags: ["AI-Powered", "Smart", "Planner"],
        copyright: "© 2026 RedCheck. Developed by Francisco Javier Molina Cuenca. All rights reserved."
    }
};

type FieldMessageKey =
    "errorEmailTaken" | "errorUsernameTaken" | "invalidUsername" | "invalidEmail" | "invalidPassword";

// Our own message per invalid field (spec: specs/register-field-errors.md),
// not the backend's English text.
const INVALID_MESSAGE: Record<RegisterField, FieldMessageKey> = {
    username: "invalidUsername",
    email: "invalidEmail",
    password: "invalidPassword",
};

const RegisterPage = () => {
    const navigate = useNavigate();
    const { language } = useLanguage(); // Language hook
    const t = translations[language as keyof typeof translations];

    const [form, setForm] = useState({ username: "", email: "", password: "" });
    // A taken or invalid field shows under itself (several at once for a
    // validation 400); everything else in the general box. Kept as keys, not
    // text, so a language switch re-translates a message already on screen.
    const [fieldErrors, setFieldErrors] = useState<Partial<Record<RegisterField, FieldMessageKey>>>({});
    const [error, setError] = useState<"errorTaken" | "errorUnavailable" | "errorUnknown" | null>(null);
    const [loading, setLoading] = useState(false);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const name = e.target.name as RegisterField;
        setForm({ ...form, [name]: e.target.value});
        if (fieldErrors[name]) {
            setFieldErrors((current) => {
                const next = { ...current };
                delete next[name];
                return next;
            });
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setFieldErrors({});
        setLoading(true);

        try {
            await register(form);
            navigate("/login");
        } catch (err) {
            const kind = registerErrorKind(err);
            if (kind === "email-taken") setFieldErrors({ email: "errorEmailTaken" });
            else if (kind === "username-taken") setFieldErrors({ username: "errorUsernameTaken" });
            else if (kind === "invalid") {
                const invalid: Partial<Record<RegisterField, FieldMessageKey>> = {};
                for (const field of registerFieldErrors(err)) invalid[field] = INVALID_MESSAGE[field];
                // A 400 naming only fields this form doesn't have: say something.
                if (Object.keys(invalid).length === 0) setError("errorUnknown");
                else setFieldErrors(invalid);
            }
            else if (kind === "taken") setError("errorTaken");
            else if (kind === "unavailable") setError("errorUnavailable");
            else setError("errorUnknown");
        } finally {
            setLoading(false);
        }
    };

    // padding: the password field leaves room on the right for its eye button.
    const inputClass = (invalid: boolean, padding = "px-4") =>
        `w-full bg-gray-50 dark:bg-gray-800 border text-gray-800 dark:text-gray-100 rounded-xl ${padding} py-3 text-sm focus:bg-white dark:focus:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-red-100 dark:focus:ring-red-900/30 focus:border-red-400 dark:focus:border-red-500 transition-all duration-300 `
        + (invalid ? "border-red-400 dark:border-red-500" : "border-gray-200 dark:border-gray-700");

    const fieldMessage = (id: string, text: string) => (
        <p id={id} className="text-xs text-red-500 dark:text-red-400 font-medium">{text}</p>
    );

    const fieldHint = (id: string, text: string) => (
        <p id={id} className="text-xs text-gray-400 dark:text-gray-500">{text}</p>
    );

    // aria-invalid / aria-describedby for a field: its error if it has one,
    // else its hint (if any).
    const fieldAria = (field: RegisterField, hasHint: boolean) => ({
        "aria-invalid": fieldErrors[field] ? true : undefined,
        "aria-describedby": fieldErrors[field]
            ? `register-${field}-error`
            : hasHint ? `register-${field}-hint` : undefined,
    });

    return (
        <PageTransition>
            <div className="relative min-h-screen flex flex-col items-center justify-center overflow-y-auto p-4 py-8">

            <AuthFloatingNav onBack={() => navigate("/login")} backAriaLabel={language === 'es' ? 'Volver' : 'Back'} />

            <div className="relative z-10 bg-white dark:bg-gray-900 p-6 sm:p-8 rounded-2xl shadow-2xl w-full max-w-md transition-colors duration-500">

                <div className="flex flex-col items-center mb-8">
                    <div className="flex items-center justify-center gap-4">
                        <div className="bg-[#cc2229] w-[52px] h-[52px] rounded-[14px] flex items-center justify-center shadow-sm flex-shrink-0">
                            <Check size={36} strokeWidth={4} className="text-white" />
                        </div>
                        <div className="flex flex-col justify-center w-max">
                            <span className="text-[34px] font-black text-gray-900 dark:text-white leading-none tracking-tight transition-colors duration-300">
                                REDCHECK
                            </span>
                            <div className="flex justify-between w-full text-[11px] font-bold text-gray-800 dark:text-gray-300 mt-1.5 tracking-wide transition-colors duration-300">
                                <span>{t.tags[0]}</span>
                                <span>{t.tags[1]}</span>
                                <span>{t.tags[2]}</span>
                            </div>
                        </div>
                    </div>

                    <div className="w-full h-px bg-gray-100 dark:bg-gray-800 my-6 transition-colors duration-300"></div>

                    <h2 className="text-gray-500 dark:text-gray-400 font-medium transition-colors duration-300">
                        {t.title}
                    </h2>
                </div>

                <form onSubmit={handleSubmit} className="flex flex-col gap-5">
                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="register-username" className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider transition-colors duration-300">
                            {t.username}
                        </label>
                        <input
                            id="register-username"
                            type="text"
                            name="username"
                            value={form.username}
                            onChange={handleChange}
                            minLength={REGISTER_RULES.usernameMinLength}
                            maxLength={REGISTER_RULES.usernameMaxLength}
                            pattern={REGISTER_RULES.usernamePattern}
                            title={t.hintUsername}
                            {...fieldAria("username", true)}
                            className={inputClass(!!fieldErrors.username)}
                            required
                        />
                        {fieldErrors.username
                            ? fieldMessage("register-username-error", t[fieldErrors.username])
                            : fieldHint("register-username-hint", t.hintUsername)}
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="register-email" className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider transition-colors duration-300">
                            {t.email}
                        </label>
                        <input
                            id="register-email"
                            type="email"
                            name="email"
                            value={form.email}
                            onChange={handleChange}
                            maxLength={REGISTER_RULES.emailMaxLength}
                            {...fieldAria("email", false)}
                            className={inputClass(!!fieldErrors.email)}
                            required
                        />
                        {fieldErrors.email && fieldMessage("register-email-error", t[fieldErrors.email])}
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="register-password" className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider transition-colors duration-300">
                            {t.password}
                        </label>
                        <PasswordInput
                            id="register-password"
                            name="password"
                            value={form.password}
                            onChange={handleChange}
                            minLength={REGISTER_RULES.passwordMinLength}
                            maxLength={REGISTER_RULES.passwordMaxLength}
                            {...fieldAria("password", true)}
                            className={fieldErrors.password
                                ? inputClass(true, "pl-4 pr-11")
                                : undefined}
                            required
                        />
                        {fieldErrors.password
                            ? fieldMessage("register-password-error", t[fieldErrors.password])
                            : fieldHint("register-password-hint", t.hintPassword)}
                    </div>

                    {/* --- LEGAL ACCEPTANCE CHECKBOX --- */}
                    <div className="flex items-start gap-2.5 mt-1">
                        <input 
                            type="checkbox" 
                            id="terms" 
                            name="terms"
                            className="mt-0.5 rounded border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-red-600 focus:ring-red-500 dark:focus:ring-red-500/50 transition-colors cursor-pointer" 
                            required 
                        />
                        <label htmlFor="terms" className="text-xs text-gray-500 dark:text-gray-400 transition-colors duration-300 cursor-pointer leading-relaxed">
                            {t.termsText}
                            <a href="/privacy" target="_blank" className="text-red-600 dark:text-red-400 hover:underline transition-colors font-medium">{t.privacyLink}</a>
                            {t.andText}
                            <a href="/terms" target="_blank" className="text-red-600 dark:text-red-400 hover:underline transition-colors font-medium">{t.termsLink}</a>.
                        </label>
                    </div>

                    {error && (
                        <p role="alert" className="text-red-500 dark:text-red-400 text-sm text-center bg-red-50 dark:bg-red-900/30 py-2 px-3 rounded-lg font-medium transition-colors duration-300">{t[error]}</p>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full flex items-center justify-center gap-2 bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 py-3 rounded-xl font-medium hover:bg-black dark:hover:bg-white transition-all duration-300 shadow-sm hover:shadow disabled:opacity-50 mt-2"
                    >
                        {loading && <Loader2 size={16} className="animate-spin" />}
                        {loading ? t.loading : t.submitBtn}
                    </button>
                </form>

                <p className="text-center text-sm text-gray-500 dark:text-gray-400 mt-8 transition-colors duration-300">
                    {t.hasAccount}{" "}
                    <Link to="/login" className="text-red-600 dark:text-red-400 font-semibold hover:text-red-700 dark:hover:text-red-300 hover:underline transition-colors duration-300">
                        {t.loginLink}
                    </Link>
                </p>

                {/* --- GDPR LEGAL LINKS AND COPYRIGHT --- */}
                <div className="mt-6 pt-6 border-t border-gray-100 dark:border-gray-800 flex flex-col items-center gap-3 transition-colors duration-300">
                    <div className="flex justify-center gap-4 text-[11px] text-gray-500 dark:text-gray-500">
                        <a href="/terms" target="_blank" className="hover:text-gray-600 dark:hover:text-gray-300 transition-colors">{t.legal}</a>
                        <span>•</span>
                        <a href="/privacy" target="_blank" className="hover:text-gray-600 dark:hover:text-gray-300 transition-colors">{t.privacy}</a>
                    </div>
                    <p className="text-[10px] text-gray-500/80 dark:text-gray-500/70 text-center">
                        {t.copyright}
                    </p>
                </div>

            </div>
            </div>
        </PageTransition>
    );
};

export default RegisterPage;