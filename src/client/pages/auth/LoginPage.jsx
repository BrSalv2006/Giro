import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { KeyRound } from "lucide-react";
import { Button, TextField, Checkbox, ShieldCheckIcon } from "../../components/common";
import { useAuth } from "../../context/AuthContext.jsx";
import { isWebAuthnSupported } from "../../services/webauthn.js";
import { AuthShell } from "./AuthShell.jsx";

export function LoginPage() {
  const navigate = useNavigate();
  const { login, verifyMfa, loginWithPasskey } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [mfaStep, setMfaStep] = useState(null);
  const [mfaCode, setMfaCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [passkeyLoading, setPasskeyLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (mfaStep) {
      if (!/^\d{6}$/.test(mfaCode.trim())) {
        setError("Introduza o código de 6 dígitos da sua app autenticadora.");
        return;
      }
      setError("");
      setLoading(true);
      try {
        await verifyMfa(mfaStep.factorId, mfaCode.trim());
        setLoading(false);
        navigate("/");
      } catch (submitError) {
        setLoading(false);
        setError(submitError.message);
      }
      return;
    }

    if (!email || !email.includes("@")) {
      setError("Por favor introduza um endereço de e-mail válido.");
      return;
    }
    if (!password) {
      setError("Por favor introduza a sua palavra-passe.");
      return;
    }

    setError("");
    setLoading(true);
    try {
      const res = await login(email, password);
      setLoading(false);
      if (res?.mfaRequired && res.factors?.length) {
        setMfaStep({ factorId: res.factors[0].id, factors: res.factors });
        return;
      }
      navigate("/");
    } catch (submitError) {
      setLoading(false);
      setError(submitError.message);
    }
  };

  const handlePasskeyLogin = async () => {
    setError("");
    setPasskeyLoading(true);
    try {
      await loginWithPasskey();
      setPasskeyLoading(false);
      navigate("/");
    } catch (passkeyError) {
      setPasskeyLoading(false);
      setError(passkeyError.message || "Falha ao autenticar com Passkey.");
    }
  };

  return (
    <AuthShell
      ariaLabelledBy="login-title"
      heroSubtitle="Ideias, pessoas e projetos no mesmo lugar. Entre e continue de onde parou."
      headerRight={
        <>
          <span className="hidden sm:inline text-sm text-fg-secondary">
            Ainda não tem uma conta?
          </span>
          <Button
            variant="tertiary"
            className="h-9 px-4 text-sm font-medium hover:bg-white/80 active:bg-white"
            onClick={() => navigate("/register")}
          >
            Criar conta
          </Button>
        </>
      }
    >
      <div className="space-y-1.5">
        <p className="text-xs font-bold tracking-wider text-brand-action uppercase">
          {mfaStep ? "VERIFICAÇÃO EM 2 PASSOS" : "BEM-VINDO DE VOLTA"}
        </p>
        <h1
          id="login-title"
          className="text-2xl sm:text-3xl font-bold text-fg-primary tracking-tight"
        >
          {mfaStep ? "Código de autenticação." : "Que bom tê-lo aqui."}
        </h1>
        <p className="text-sm text-fg-secondary">
          {mfaStep
            ? "Introduza o código de 6 dígitos da sua aplicação autenticadora."
            : "Entre na sua conta para aceder ao seu espaço."}
        </p>
      </div>

      <form
        key={mfaStep ? "mfa-verify" : "password-login"}
        onSubmit={handleSubmit}
        className="space-y-3.5"
        noValidate
      >
        {error && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-feedback-errorBg text-feedback-errorFg text-xs font-medium border border-feedback-errorBorder"
          >
            {error}
          </div>
        )}

        {mfaStep ? (
          <>
            <TextField
              key="mfa-totp-input"
              id="mfa-totp-code"
              label="Código MFA (6 dígitos)"
              name="totp"
              type="text"
              value={mfaCode}
              onChange={(e) => setMfaCode(e.target.value)}
              placeholder="123456"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="one-time-code"
              maxLength={6}
              required
              autoFocus
              className="bg-bg-surface"
            />
            <Button
              type="submit"
              variant="primary"
              loading={loading}
              className="w-full h-11 text-base font-semibold shadow-xs"
            >
              Verificar código
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="w-full h-10 text-xs"
              onClick={() => {
                setMfaStep(null);
                setMfaCode("");
                setError("");
              }}
            >
              Voltar ao início de sessão
            </Button>
          </>
        ) : (
          <>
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

            <TextField
              label="Palavra-passe"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Ex: ••••••••"
              required
              autoComplete="current-password"
              className="bg-bg-surface"
            />

            <div className="flex items-center justify-between pt-0.5">
              <Checkbox
                label="Lembrar-me"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              <Link
                to="/forgot-password"
                className="text-sm font-medium text-brand-action hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focusRing rounded"
              >
                Recuperar palavra-passe
              </Link>
            </div>

            <Button
              type="submit"
              variant="primary"
              loading={loading}
              className="w-full h-11 text-base font-semibold shadow-xs"
            >
              Entrar
            </Button>

            {isWebAuthnSupported() && (
              <Button
                type="button"
                variant="secondary"
                loading={passkeyLoading}
                onClick={handlePasskeyLogin}
                icon={KeyRound}
                className="w-full h-11 text-sm font-semibold"
              >
                Entrar com Passkey
              </Button>
            )}
          </>
        )}
      </form>

      <div className="space-y-2.5 pt-1">
        <div className="h-px bg-border-subtle w-full" aria-hidden="true" />
        <div className="flex items-center justify-center gap-2 text-xs text-fg-secondary">
          <ShieldCheckIcon size={14} className="text-tone-success-fg shrink-0" />
          <span>Os seus dados protegidos, sempre. Encriptação ponta a ponta.</span>
        </div>
      </div>
    </AuthShell>
  );
}

export default LoginPage;
