import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Mail,
  Shield,
  CheckCircle2,
  Settings,
  Lock,
  KeyRound,
  Smartphone,
  Trash2,
  Plus,
} from "lucide-react";
import { Avatar, Button, TextField } from "../../components/common";
import { useAuth } from "../../context/AuthContext.jsx";
import { apiRequest } from "../../services/api.js";
import { createPasskeyCredential, isWebAuthnSupported } from "../../services/webauthn.js";
import { NAME_REGEX, NAME_ERROR } from "../auth/authValidation.js";

function splitFullName(fullName = "") {
  const parts = String(fullName).trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { firstName: parts[0] || "", lastName: "" };
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
}

export function ProfilePage() {
  const { currentUser, roleLabel, roleCode, permissions, updateProfile, verifyMfa } = useAuth();
  const initial = currentUser?.firstName
    ? { firstName: currentUser.firstName, lastName: currentUser.lastName || "" }
    : splitFullName(currentUser?.name);

  const [firstName, setFirstName] = useState(initial.firstName);
  const [lastName, setLastName] = useState(initial.lastName);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Estado MFA (TOTP)
  const [mfaFactors, setMfaFactors] = useState([]);
  const [mfaLoading, setMfaLoading] = useState(false);
  const [enrollData, setEnrollData] = useState(null);
  const [totpCode, setTotpCode] = useState("");
  const [securityError, setSecurityError] = useState("");
  const [securitySuccess, setSecuritySuccess] = useState("");

  // Estado das passkeys
  const [passkeys, setPasskeys] = useState([]);
  const [passkeyName, setPasskeyName] = useState("");
  const [passkeyLoading, setPasskeyLoading] = useState(false);

  const loadSecurity = useCallback(async () => {
    try {
      const [mfaRes, pkRes] = await Promise.allSettled([
        apiRequest("/auth/mfa/factors"),
        apiRequest("/auth/passkeys"),
      ]);
      if (mfaRes.status === "fulfilled") setMfaFactors(mfaRes.value?.factors || []);
      if (pkRes.status === "fulfilled") setPasskeys(pkRes.value?.passkeys || []);
    } catch {
      // Ignora erros de segurança quando MFA/Passkeys estão desativados
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      loadSecurity();
    });
  }, [loadSecurity]);

  const handleSubmit = async (e) => {
    e?.preventDefault();
    const cleanFirstName = firstName.trim();
    const cleanLastName = lastName.trim();

    if (!cleanFirstName || !cleanLastName) {
      setError("Por favor indique o seu nome e apelido.");
      setSuccess("");
      return;
    }
    if (!NAME_REGEX.test(cleanFirstName) || !NAME_REGEX.test(cleanLastName)) {
      setError(NAME_ERROR);
      setSuccess("");
      return;
    }

    setError("");
    setSuccess("");
    setSaving(true);
    try {
      await updateProfile({ firstName: cleanFirstName, lastName: cleanLastName });
      setSuccess("Perfil atualizado com sucesso.");
    } catch (submitError) {
      setError(submitError.message || "Não foi possível atualizar o perfil.");
    } finally {
      setSaving(false);
    }
  };

  const handleStartEnrollMfa = async () => {
    setSecurityError("");
    setSecuritySuccess("");
    setMfaLoading(true);
    try {
      const data = await apiRequest("/auth/mfa/enroll", {
        method: "POST",
        body: JSON.stringify({ friendlyName: "App Autenticadora" }),
      });
      setEnrollData(data);
      setTotpCode("");
    } catch (err) {
      setSecurityError(err.message || "Não foi possível iniciar a configuração de MFA.");
    } finally {
      setMfaLoading(false);
    }
  };

  const handleConfirmEnrollMfa = async (e) => {
    e?.preventDefault();
    if (!enrollData?.factorId) return;
    if (!/^\d{6}$/.test(totpCode.trim())) {
      setSecurityError("Introduza o código de 6 dígitos gerado pela app autenticadora.");
      return;
    }
    setSecurityError("");
    setSecuritySuccess("");
    setMfaLoading(true);
    try {
      await verifyMfa(enrollData.factorId, totpCode.trim());
      setEnrollData(null);
      setTotpCode("");
      setSecuritySuccess("Autenticação Multifator (MFA) ativada com sucesso.");
      await loadSecurity();
    } catch (err) {
      setSecurityError(err.message || "Código inválido. Tente novamente.");
    } finally {
      setMfaLoading(false);
    }
  };

  const handleRemoveMfaFactor = async (factorId) => {
    setSecurityError("");
    setSecuritySuccess("");
    setMfaLoading(true);
    try {
      await apiRequest(`/auth/mfa/factors/${factorId}`, { method: "DELETE" });
      setSecuritySuccess("Fator MFA removido.");
      await loadSecurity();
    } catch (err) {
      setSecurityError(err.message || "Não foi possível remover o fator MFA.");
    } finally {
      setMfaLoading(false);
    }
  };

  const handleAddPasskey = async () => {
    setSecurityError("");
    setSecuritySuccess("");
    setPasskeyLoading(true);
    try {
      const { challengeId, options } = await apiRequest("/auth/passkeys/register/start", {
        method: "POST",
      });
      const credential = await createPasskeyCredential(options);
      await apiRequest("/auth/passkeys/register/verify", {
        method: "POST",
        body: JSON.stringify({
          challengeId,
          credential,
          friendlyName: passkeyName.trim() || "Este dispositivo",
        }),
      });
      setPasskeyName("");
      setSecuritySuccess("Passkey registada com sucesso.");
      await loadSecurity();
    } catch (err) {
      setSecurityError(err.message || "Não foi possível registar a Passkey.");
    } finally {
      setPasskeyLoading(false);
    }
  };

  const handleDeletePasskey = async (passkeyId) => {
    setSecurityError("");
    setSecuritySuccess("");
    setPasskeyLoading(true);
    try {
      await apiRequest(`/auth/passkeys/${passkeyId}`, { method: "DELETE" });
      setSecuritySuccess("Passkey removida.");
      await loadSecurity();
    } catch (err) {
      setSecurityError(err.message || "Não foi possível remover a Passkey.");
    } finally {
      setPasskeyLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-10">
      <div>
        <h1 className="text-2xl font-bold text-fg-primary tracking-tight">O Meu Perfil</h1>
        <p className="text-sm text-fg-secondary mt-1">
          Gerir os dados da sua conta pessoal e a segurança de acesso no GIRO.
        </p>
      </div>

      {/* Cartão de Resumo da Conta */}
      <div className="bg-bg-surface rounded-2xl border border-border-subtle p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar name={currentUser?.name || "Utilizador"} size={56} status="online" />
          <div>
            <h2 className="text-lg font-bold text-fg-primary">
              {currentUser?.name || "Utilizador"}
            </h2>
            <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-fg-secondary">
              <span className="inline-flex items-center gap-1">
                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                {currentUser?.email}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium bg-brand-selection text-brand-action">
                <Shield className="w-3 h-3" aria-hidden="true" />
                {roleLabel} ({roleCode})
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium bg-[#DCFCE7] text-[#166534] dark:bg-[#123823] dark:text-[#86EFAC]">
                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                Conta ativa
              </span>
            </div>
          </div>
        </div>

        {permissions?.canManageUsers && (
          <Link
            to="/definicoes"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium border border-border-subtle bg-bg-page hover:bg-bg-disabled-emphasis text-fg-primary transition-colors self-start sm:self-center"
          >
            <Settings className="w-4 h-4 text-fg-secondary" aria-hidden="true" />
            <span>Definições da Equipa</span>
          </Link>
        )}
      </div>

      {/* Formulário de Dados Pessoais */}
      <form
        onSubmit={handleSubmit}
        className="bg-bg-surface rounded-2xl border border-border-subtle p-6 shadow-xs space-y-5"
        noValidate
      >
        <div>
          <h3 className="text-base font-bold text-fg-primary">Dados Pessoais</h3>
          <p className="text-xs text-fg-secondary mt-0.5">
            O nome e apelido são sincronizados diretamente com a sua conta Supabase Auth.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-feedback-errorBg text-feedback-errorFg text-xs font-medium border border-feedback-errorBorder"
          >
            {error}
          </div>
        )}
        {success && (
          <div
            role="status"
            className="p-3 rounded-lg bg-[#DCFCE7] text-[#166534] dark:bg-[#123823] dark:text-[#86EFAC] text-xs font-medium border border-[#BBF7D0] dark:border-[#22C55E]/40"
          >
            {success}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <TextField
            label="Nome"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            placeholder="Ex: Ana"
            required
          />
          <TextField
            label="Apelido"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            placeholder="Ex: Silva"
            required
          />
        </div>

        <TextField
          label="E-mail"
          type="email"
          value={currentUser?.email || ""}
          disabled
          helperText="O endereço de e-mail é gerido pela autenticação Supabase."
        />

        <div className="flex justify-end">
          <Button type="submit" variant="primary" isLoading={saving} disabled={saving}>
            Guardar alterações
          </Button>
        </div>
      </form>

      {/* Segurança da Conta: MFA (TOTP) & Passkeys */}
      <div className="bg-bg-surface rounded-2xl border border-border-subtle p-6 shadow-xs space-y-6">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-bg-page border border-border-subtle flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5 text-fg-secondary" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-base font-bold text-fg-primary">Segurança da Conta</h3>
            <p className="text-xs text-fg-secondary mt-0.5">
              Proteja o acesso com Autenticação Multifator (TOTP) e Passkeys biométricas (WebAuthn).
            </p>
          </div>
        </div>

        {securityError && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-feedback-errorBg text-feedback-errorFg text-xs font-medium border border-feedback-errorBorder"
          >
            {securityError}
          </div>
        )}
        {securitySuccess && (
          <div
            role="status"
            className="p-3 rounded-lg bg-[#DCFCE7] text-[#166534] dark:bg-[#123823] dark:text-[#86EFAC] text-xs font-medium border border-[#BBF7D0] dark:border-[#22C55E]/40"
          >
            {securitySuccess}
          </div>
        )}

        {/* Secção MFA (TOTP) */}
        <div className="border-t border-border-subtle pt-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Smartphone className="w-4 h-4 text-brand-action" aria-hidden="true" />
              <div>
                <h4 className="text-sm font-semibold text-fg-primary">
                  Autenticação de Dois Fatores (TOTP)
                </h4>
                <p className="text-xs text-fg-secondary">
                  Use Google Authenticator, 1Password ou outra app compatível.
                </p>
              </div>
            </div>
            {!enrollData && (
              <Button
                type="button"
                variant="secondary"
                icon={Plus}
                isLoading={mfaLoading}
                onClick={handleStartEnrollMfa}
              >
                Ativar MFA (TOTP)
              </Button>
            )}
          </div>

          {enrollData && (
            <form
              onSubmit={handleConfirmEnrollMfa}
              className="p-4 rounded-xl bg-bg-page border border-border-subtle space-y-4"
            >
              <div className="flex flex-col sm:flex-row items-center gap-4">
                {enrollData.qrCode && (
                  <img
                    src={enrollData.qrCode}
                    alt="QR Code para aplicação autenticadora"
                    className="w-36 h-36 rounded-lg bg-white p-2 border border-border-subtle shrink-0"
                  />
                )}
                <div className="space-y-2 text-xs text-fg-secondary">
                  <p className="font-semibold text-fg-primary">
                    1. Leia o QR Code na sua app autenticadora
                  </p>
                  {enrollData.secret && (
                    <p>
                      Chave manual:{" "}
                      <code className="px-1.5 py-0.5 rounded bg-bg-surface border border-border-subtle font-mono text-fg-primary">
                        {enrollData.secret}
                      </code>
                    </p>
                  )}
                  <p>2. Introduza abaixo o código de 6 dígitos para concluir a ativação.</p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 items-end">
                <div className="flex-1 w-full">
                  <TextField
                    label="Código de verificação (6 dígitos)"
                    name="totp"
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    placeholder="123456"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                  />
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setEnrollData(null);
                      setTotpCode("");
                    }}
                  >
                    Cancelar
                  </Button>
                  <Button type="submit" variant="primary" isLoading={mfaLoading}>
                    Confirmar e ativar
                  </Button>
                </div>
              </div>
            </form>
          )}

          {mfaFactors.length > 0 && (
            <div className="divide-y divide-border-subtle rounded-xl border border-border-subtle">
              {mfaFactors.map((factor) => (
                <div key={factor.id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-fg-primary">{factor.friendlyName}</p>
                    <p className="text-xs text-fg-secondary">
                      {factor.factorType?.toUpperCase()} ·{" "}
                      {factor.status === "verified" ? "Verificado" : "Pendente"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveMfaFactor(factor.id)}
                    className="p-2 rounded-lg text-fg-secondary hover:text-[#DC2626] hover:bg-[#FEE2E2] dark:hover:bg-[#451B1B] transition-colors cursor-pointer"
                    aria-label={`Remover ${factor.friendlyName}`}
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Secção Passkeys (WebAuthn) */}
        <div className="border-t border-border-subtle pt-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <KeyRound className="w-4 h-4 text-brand-action" aria-hidden="true" />
            <div>
              <h4 className="text-sm font-semibold text-fg-primary">Passkeys (WebAuthn)</h4>
              <p className="text-xs text-fg-secondary">
                Inicie sessão sem palavra-passe com Windows Hello, Touch ID ou chave física.
              </p>
            </div>
          </div>

          {isWebAuthnSupported() ? (
            <div className="flex flex-col sm:flex-row gap-3 items-end">
              <div className="flex-1 w-full">
                <TextField
                  label="Nome do dispositivo (opcional)"
                  value={passkeyName}
                  onChange={(e) => setPasskeyName(e.target.value)}
                  placeholder="Ex: Portátil Trabalho"
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                icon={Plus}
                isLoading={passkeyLoading}
                onClick={handleAddPasskey}
              >
                Adicionar Passkey
              </Button>
            </div>
          ) : (
            <p className="text-xs text-fg-secondary">
              Este navegador não suporta Passkeys (WebAuthn).
            </p>
          )}

          {passkeys.length > 0 && (
            <div className="divide-y divide-border-subtle rounded-xl border border-border-subtle">
              {passkeys.map((pk) => (
                <div key={pk.id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-fg-primary">
                      {pk.friendly_name || "Passkey"}
                    </p>
                    <p className="text-xs text-fg-secondary">
                      Criada em{" "}
                      {pk.created_at ? new Date(pk.created_at).toLocaleDateString("pt-PT") : "—"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeletePasskey(pk.id)}
                    className="p-2 rounded-lg text-fg-secondary hover:text-[#DC2626] hover:bg-[#FEE2E2] dark:hover:bg-[#451B1B] transition-colors cursor-pointer"
                    aria-label={`Remover passkey ${pk.friendly_name || pk.id}`}
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default ProfilePage;
