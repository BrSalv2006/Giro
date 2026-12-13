import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, TextField, ShieldCheckIcon, CheckIcon } from "../../components/common";
import { apiRequest } from "../../services/api.js";
import { AuthShell } from "./AuthShell.jsx";
import { PASSWORD_RULE, PASSWORD_HINT, PASSWORD_ERROR } from "./authValidation.js";

export function ResetPasswordPage() {
  const navigate = useNavigate();

  const recoveryTokens = useMemo(() => {
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    return {
      accessToken: hashParams.get("access_token") || "",
      refreshToken: hashParams.get("refresh_token") || "",
    };
  }, []);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!recoveryTokens.accessToken || !recoveryTokens.refreshToken) {
      setError("Link de recuperação inválido ou expirado. Peça um novo link.");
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

    setError("");
    setLoading(true);
    try {
      await apiRequest("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({
          accessToken: recoveryTokens.accessToken,
          refreshToken: recoveryTokens.refreshToken,
          password,
        }),
      });
      window.history.replaceState(null, "", window.location.pathname);
      setLoading(false);
      setIsSuccess(true);
    } catch (submitError) {
      setLoading(false);
      setError(submitError.message);
    }
  };

  return (
    <AuthShell
      ariaLabelledBy="reset-title"
      heroSubtitle="Defina uma nova palavra-passe segura para voltar a aceder ao seu espaço."
      headerRight={
        <Button
          variant="tertiary"
          className="h-9 px-4 text-sm font-medium hover:bg-white/80 active:bg-white"
          onClick={() => navigate("/login")}
        >
          Entrar
        </Button>
      }
    >
      {isSuccess ? (
        <div className="p-6 rounded-2xl bg-bg-surface border border-[#BBF7D0] dark:border-[#22C55E]/40 shadow-sm space-y-4 text-center animate-in fade-in zoom-in-95 duration-200">
          <div className="w-14 h-14 rounded-full bg-[#DCFCE7] text-[#166534] mx-auto flex items-center justify-center">
            <CheckIcon size={28} className="text-[#16A34A]" />
          </div>
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-fg-primary">Palavra-passe atualizada!</h2>
            <p className="text-sm text-fg-secondary">
              Já pode iniciar sessão com a sua nova palavra-passe.
            </p>
          </div>
          <Button
            variant="primary"
            className="w-full h-11 text-sm font-semibold"
            onClick={() => navigate("/login")}
          >
            Ir para o início de sessão
          </Button>
        </div>
      ) : (
        <>
          <div className="space-y-1.5">
            <p className="text-xs font-bold tracking-wider text-brand-action uppercase">
              NOVA PALAVRA-PASSE
            </p>
            <h1
              id="reset-title"
              className="text-2xl sm:text-3xl font-bold text-fg-primary tracking-tight"
            >
              Redefinir palavra-passe
            </h1>
            <p className="text-sm text-fg-secondary">{PASSWORD_HINT}</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
            {error && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-feedback-errorBg text-feedback-errorFg text-xs font-medium border border-feedback-errorBorder"
              >
                {error}
              </div>
            )}

            <TextField
              label="Nova palavra-passe"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              helperText="Mínimo 8 caracteres, com letras e números."
              required
              autoComplete="new-password"
              className="bg-bg-surface"
            />

            <TextField
              label="Confirmar nova palavra-passe"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              required
              autoComplete="new-password"
              className="bg-bg-surface"
            />

            <Button
              type="submit"
              variant="primary"
              loading={loading}
              className="w-full h-11 text-base font-semibold shadow-xs"
            >
              Guardar palavra-passe
            </Button>
          </form>

          <div className="space-y-2.5 pt-1">
            <div className="h-px bg-border-subtle w-full" aria-hidden="true" />
            <div className="flex items-center justify-center gap-2 text-xs text-fg-secondary">
              <ShieldCheckIcon size={14} className="text-[#16A34A] shrink-0" />
              <span>Recuperação protegida com sessão temporária segura.</span>
            </div>
          </div>
        </>
      )}
    </AuthShell>
  );
}

export default ResetPasswordPage;
