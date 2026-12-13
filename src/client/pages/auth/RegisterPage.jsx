import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, TextField, Checkbox, ShieldCheckIcon, CheckIcon } from "../../components/common";
import { useAuth } from "../../context/AuthContext.jsx";
import { AuthShell } from "./AuthShell.jsx";
import {
  NAME_REGEX,
  PASSWORD_RULE,
  PASSWORD_HINT,
  PASSWORD_ERROR,
  NAME_ERROR,
} from "./authValidation.js";

export function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);
  const [requiresConfirmation, setRequiresConfirmation] = useState(false);

  const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();

  const handleSubmit = async (e) => {
    e?.preventDefault();

    const cleanFirstName = firstName.trim();
    const cleanLastName = lastName.trim();

    if (!cleanFirstName) {
      setError("Por favor indique o seu nome.");
      return;
    }
    if (!cleanLastName) {
      setError("Por favor indique o seu apelido.");
      return;
    }
    if (!NAME_REGEX.test(cleanFirstName) || !NAME_REGEX.test(cleanLastName)) {
      setError(NAME_ERROR);
      return;
    }
    if (!email || !email.includes("@")) {
      setError("Por favor indique um e-mail válido.");
      return;
    }
    if (!PASSWORD_RULE.test(password)) {
      setError(PASSWORD_ERROR);
      return;
    }
    if (password !== confirmPassword) {
      setError("As palavras-passe indicadas não coincidem.");
      return;
    }
    if (!termsAccepted) {
      setError("Deve aceitar os Termos de utilização e a Política de privacidade para continuar.");
      return;
    }

    setError("");
    setLoading(true);
    try {
      const result = await register({
        firstName: cleanFirstName,
        lastName: cleanLastName,
        email,
        password,
      });
      setLoading(false);
      setRequiresConfirmation(Boolean(result?.requiresEmailConfirmation));
      setIsSuccess(true);
    } catch (submitError) {
      setLoading(false);
      setError(submitError.message);
    }
  };

  return (
    <AuthShell
      ariaLabelledBy="register-title"
      heroSubtitle="Ideias, pessoas e projetos no mesmo lugar. Crie a sua conta e encontre o seu espaço."
      headerRight={
        <>
          <span className="hidden sm:inline text-sm text-fg-secondary">Já tem uma conta?</span>
          <Button
            variant="tertiary"
            className="h-9 px-4 text-sm font-medium hover:bg-white/80 active:bg-white"
            onClick={() => navigate("/login")}
          >
            Entrar
          </Button>
        </>
      }
    >
      {isSuccess ? (
        <div className="p-6 rounded-2xl bg-bg-surface border border-[#BBF7D0] dark:border-[#22C55E]/40 shadow-sm space-y-4 text-center animate-in fade-in zoom-in-95 duration-200">
          <div className="w-14 h-14 rounded-full bg-[#DCFCE7] text-[#166534] mx-auto flex items-center justify-center">
            <CheckIcon size={28} className="text-[#16A34A]" />
          </div>
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-fg-primary">
              {requiresConfirmation ? "Verifique o seu e-mail" : "Conta criada com sucesso!"}
            </h2>
            <p className="text-sm text-fg-secondary">
              {requiresConfirmation ? (
                <>
                  Enviámos um link de confirmação para <strong>{email}</strong>. Confirme a sua
                  conta antes de iniciar sessão.
                </>
              ) : (
                <>
                  Bem-vindo ao Giro, <strong>{fullName}</strong>. A sua conta foi configurada e está
                  pronta para uso.
                </>
              )}
            </p>
          </div>
          <div className="pt-2 flex flex-col gap-2">
            {!requiresConfirmation && (
              <Button
                variant="primary"
                className="w-full h-11 text-sm font-semibold"
                onClick={() => navigate("/")}
              >
                Entrar na plataforma
              </Button>
            )}
            <Button
              variant={requiresConfirmation ? "primary" : "secondary"}
              className={
                requiresConfirmation
                  ? "w-full h-11 text-sm font-semibold"
                  : "w-full h-10 text-xs font-medium"
              }
              onClick={() => navigate("/login")}
            >
              Ir para a página de início de sessão
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="space-y-1">
            <p className="text-xs font-bold tracking-wider text-brand-action uppercase">
              COMECE A SUA JORNADA
            </p>
            <h1
              id="register-title"
              className="text-2xl sm:text-[28px] font-bold text-fg-primary tracking-tight"
            >
              Crie a sua conta no Giro.
            </h1>
            <p className="text-sm text-fg-secondary">
              Um novo espaço para as suas ideias e ligações.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3" noValidate>
            {error && (
              <div
                role="alert"
                className="p-2.5 rounded-lg bg-feedback-errorBg text-feedback-errorFg text-xs font-medium border border-feedback-errorBorder"
              >
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <TextField
                label="Nome"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Ex: Ana"
                required
                autoComplete="given-name"
                className="bg-bg-surface"
              />
              <TextField
                label="Apelido"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Ex: Silva"
                required
                autoComplete="family-name"
                className="bg-bg-surface"
              />
            </div>

            <TextField
              label="E-mail"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Ex: utilizador@empresa.com"
              required
              autoComplete="email"
              className="bg-bg-surface"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <TextField
                label="Palavra-passe"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                autoComplete="new-password"
                className="bg-bg-surface"
              />
              <TextField
                label="Confirmar palavra-passe"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                required
                autoComplete="new-password"
                className="bg-bg-surface"
              />
            </div>
            <p className="text-xs text-fg-secondary -mt-1">{PASSWORD_HINT}</p>

            <div className="pt-0.5">
              <Checkbox
                id="terms-checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                label="Li e aceito os Termos de utilização e a Política de privacidade."
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              loading={loading}
              className="w-full h-11 text-base font-semibold shadow-xs"
            >
              Criar conta
            </Button>
          </form>

          <div className="space-y-2 pt-1">
            <div className="h-px bg-border-subtle w-full" aria-hidden="true" />
            <div className="flex items-center justify-center gap-2 text-xs text-fg-secondary">
              <ShieldCheckIcon size={14} className="text-[#16A34A] shrink-0" />
              <span>Os seus dados protegidos, sempre. © 2026 Giro.</span>
            </div>
          </div>
        </>
      )}
    </AuthShell>
  );
}

export default RegisterPage;
