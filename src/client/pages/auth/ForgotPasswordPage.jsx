import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, TextField, ShieldCheckIcon } from "../../components/common";
import { apiRequest } from "../../services/api.js";
import {
  AuthShell,
  AuthHeaderLoginLink,
  AuthErrorAlert,
  AuthSuccessCard,
  useAuthFormState,
} from "./AuthShell.jsx";

export function ForgotPasswordPage() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const { loading, setLoading, error, setError, isSuccess, setIsSuccess } = useAuthFormState();

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!email || !email.includes("@")) {
      setError("Por favor indique um e-mail válido associado à sua conta.");
      return;
    }

    setError("");
    setLoading(true);
    try {
      await apiRequest("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setLoading(false);
      setIsSuccess(true);
    } catch (submitError) {
      setLoading(false);
      setError(submitError.message);
    }
  };

  const handleResend = async () => {
    setError("");
    setLoading(true);
    try {
      await apiRequest("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
    } catch (resendError) {
      setError(resendError.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      ariaLabelledBy="forgot-title"
      heroSubtitle="Ideias, pessoas e projetos no mesmo lugar. O seu espaço espera por si."
      headerRight={<AuthHeaderLoginLink onLogin={() => navigate("/login")} />}
    >
      {isSuccess ? (
        <AuthSuccessCard
          title="Link de recuperação enviado!"
          actions={
            <div className="pt-2 flex flex-col gap-2.5">
              <Button
                variant="primary"
                className="w-full h-11 text-sm font-semibold"
                onClick={() => navigate("/login")}
              >
                Voltar ao início de sessão
              </Button>
              <Button
                variant="secondary"
                loading={loading}
                className="w-full h-10 text-xs font-medium"
                onClick={handleResend}
              >
                Reenviar link por e-mail
              </Button>
            </div>
          }
        >
          <p className="text-sm text-fg-secondary leading-relaxed">
            Enviámos uma mensagem para <strong className="text-fg-primary">{email}</strong> com
            instruções seguras para redefinir a sua palavra-passe.
          </p>
          <p className="text-xs text-fg-secondary/80">
            Se não encontrar o e-mail, verifique a pasta de spam.
          </p>
        </AuthSuccessCard>
      ) : (
        <>
          <div className="space-y-1.5">
            <p className="text-xs font-bold tracking-wider text-brand-action uppercase">
              RECUPERAR ACESSO
            </p>
            <h1
              id="forgot-title"
              className="text-2xl sm:text-3xl font-bold text-fg-primary tracking-tight"
            >
              Esqueceu-se da sua palavra-passe?
            </h1>
            <p className="text-sm text-fg-secondary leading-relaxed">
              Acontece. Indique o e-mail da sua conta e enviaremos um link para definir a nova
              palavra-passe.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
            <AuthErrorAlert error={error} />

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

            <div className="space-y-2.5 pt-1">
              <Button
                type="submit"
                variant="primary"
                loading={loading}
                className="w-full h-11 text-base font-semibold shadow-xs"
              >
                Enviar link de recuperação
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="w-full h-10 text-sm font-medium"
                onClick={() => navigate("/login")}
              >
                Voltar ao início de sessão
              </Button>
            </div>

            <p className="text-center text-xs text-fg-secondary pt-1">
              Não encontrou o e-mail? Verifique também a pasta de spam.
            </p>
          </form>

          <div className="space-y-2.5 pt-1">
            <div className="h-px bg-border-subtle w-full" aria-hidden="true" />
            <div className="flex items-center justify-center gap-2 text-xs text-fg-secondary">
              <ShieldCheckIcon size={14} className="text-tone-success-fg shrink-0" />
              <span>Proteção e recuperação segura com cifra SSL.</span>
            </div>
          </div>
        </>
      )}
    </AuthShell>
  );
}

export default ForgotPasswordPage;
