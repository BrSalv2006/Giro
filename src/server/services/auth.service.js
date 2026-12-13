import { createClient } from "@supabase/supabase-js";

const toSafeUser = (user) => ({
  id: user.idUtilizador,
  firstName: user.firstName ?? "",
  lastName: user.lastName ?? "",
  nome: user.nome,
  email: user.email,
  papel: user.papel,
  ativo: user.ativo,
});

const composeFullName = (metadata) =>
  [metadata?.first_name, metadata?.last_name].filter(Boolean).join(" ").trim() ||
  metadata?.display_name ||
  "";

export function authService(repo, env, supabase) {
  const createUserClient = async (accessToken, refreshToken) => {
    const client = supabase._usersById
      ? supabase
      : createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
    const { error } = await client.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken || accessToken,
    });
    if (error) throw Object.assign(new Error("Sessão inválida"), { status: 401 });
    return client;
  };

  const ensureLocalUser = async ({ id, firstName, lastName, nome, email }) => {
    let user = id ? await repo.findById("Utilizador", id) : null;
    if (!user && email) user = await repo.findUserByEmail(email);
    if (!user) {
      const resolvedFirst = firstName || nome?.split(" ")[0] || email.split("@")[0];
      const resolvedLast = lastName || "";
      const created = await repo.create("Utilizador", {
        idUtilizador: id,
        firstName: resolvedFirst,
        lastName: resolvedLast,
        papel: "P04",
        ativo: true,
      });
      user = {
        ...created,
        firstName: resolvedFirst,
        lastName: resolvedLast,
        nome: nome || email.split("@")[0],
        email,
      };
    }
    return user;
  };

  return {
    async register({ firstName, lastName, email, password }) {
      const nome = `${firstName} ${lastName}`.trim();
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { first_name: firstName, last_name: lastName, display_name: nome } },
      });
      if (error) {
        const isDuplicate = /already registered|already exists/i.test(error.message);
        throw Object.assign(new Error(isDuplicate ? "Email já registado" : error.message), {
          status: isDuplicate ? 409 : 400,
        });
      }
      if (!data.user)
        throw Object.assign(new Error("Falha ao registar utilizador"), { status: 400 });

      const user = await ensureLocalUser({ id: data.user.id, firstName, lastName, nome, email });
      return {
        user: toSafeUser({ ...user, email: user.email || data.user.email || email }),
        session: data.session
          ? { accessToken: data.session.access_token, refreshToken: data.session.refresh_token }
          : null,
        requiresEmailConfirmation: !data.session,
      };
    },

    async login({ email, password }) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error || !data.user || !data.session) {
        throw Object.assign(new Error("Credenciais inválidas"), { status: 401 });
      }
      const user = await ensureLocalUser({
        id: data.user.id,
        nome: composeFullName(data.user.user_metadata),
        email: data.user.email ?? email,
      });
      if (user.ativo === false) throw Object.assign(new Error("Conta desativada"), { status: 403 });
      const verifiedFactors = (data.user.factors || []).filter((f) => f.status === "verified");
      return {
        user: toSafeUser({ ...user, email: user.email || data.user.email || email }),
        mfaRequired: verifiedFactors.length > 0,
        factors: verifiedFactors.map((f) => ({
          id: f.id,
          friendlyName: f.friendly_name || "Autenticador",
          factorType: f.factor_type,
        })),
        session: {
          accessToken: data.session.access_token,
          refreshToken: data.session.refresh_token,
        },
      };
    },

    async refresh(refreshToken) {
      if (!refreshToken) throw Object.assign(new Error("Sessão expirada"), { status: 401 });
      const { data, error } = await supabase.auth.refreshSession({ refresh_token: refreshToken });
      if (error || !data.session || !data.user)
        throw Object.assign(new Error("Sessão expirada"), { status: 401 });

      const user = await ensureLocalUser({
        id: data.user.id,
        nome: composeFullName(data.user.user_metadata),
        email: data.user.email,
      });
      if (user.ativo === false) throw Object.assign(new Error("Conta desativada"), { status: 403 });
      const verifiedFactors = (data.user.factors || []).filter((f) => f.status === "verified");
      return {
        user: toSafeUser({ ...user, email: user.email || data.user.email }),
        mfaRequired: verifiedFactors.length > 0,
        factors: verifiedFactors.map((f) => ({
          id: f.id,
          friendlyName: f.friendly_name || "Autenticador",
          factorType: f.factor_type,
        })),
        session: {
          accessToken: data.session.access_token,
          refreshToken: data.session.refresh_token,
        },
      };
    },

    async forgotPassword(email) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${env.FRONTEND_ORIGIN}/reset-password`,
      });
      if (error) throw Object.assign(new Error(error.message), { status: 400 });
      return { ok: true };
    },

    async resetPassword({ accessToken, refreshToken, password }) {
      const { error: sessionError } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      if (sessionError)
        throw Object.assign(new Error("Link de recuperação inválido ou expirado"), { status: 401 });
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw Object.assign(new Error(error.message), { status: 400 });
      return { ok: true };
    },

    async me(userId, { accessToken, refreshToken, aal = "aal1", email = "" } = {}) {
      const user = await repo.findById("Utilizador", userId);
      if (!user || user.ativo === false)
        throw Object.assign(new Error("Conta desativada"), { status: 403 });
      let mfaRequired = false;
      if (accessToken && aal === "aal1") {
        try {
          const client = await createUserClient(accessToken, refreshToken);
          const { data } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
          if (data?.currentLevel === "aal1" && data?.nextLevel === "aal2") {
            mfaRequired = true;
          }
        } catch {
          mfaRequired = false;
        }
      }
      return { user: toSafeUser({ ...user, email: user.email || email }), aal, mfaRequired };
    },

    async updateProfile({ accessToken, refreshToken, userId, email = "", firstName, lastName }) {
      const nome = `${firstName} ${lastName}`.trim();
      const client = await createUserClient(accessToken, refreshToken);

      const { error } = await client.auth.updateUser({
        data: { first_name: firstName, last_name: lastName, display_name: nome },
      });
      if (error) throw Object.assign(new Error(error.message), { status: 400 });

      const user = await repo.findById("Utilizador", userId);
      if (!user) throw Object.assign(new Error("Utilizador não encontrado"), { status: 404 });
      return {
        user: toSafeUser({ ...user, firstName, lastName, nome, email: user.email || email }),
      };
    },

    async listMfaFactors({ accessToken, refreshToken }) {
      const client = await createUserClient(accessToken, refreshToken);
      const [{ data: factorsData, error: factorsErr }, { data: aalData }] = await Promise.all([
        client.auth.mfa.listFactors(),
        client.auth.mfa.getAuthenticatorAssuranceLevel(),
      ]);
      if (factorsErr) throw Object.assign(new Error(factorsErr.message), { status: 400 });
      const allFactors = [...(factorsData?.totp || []), ...(factorsData?.phone || [])];
      return {
        aal: aalData?.currentLevel || "aal1",
        nextLevel: aalData?.nextLevel || "aal1",
        factors: allFactors.map((f) => ({
          id: f.id,
          friendlyName: f.friendly_name || "Autenticador",
          factorType: f.factor_type,
          status: f.status,
          createdAt: f.created_at,
        })),
      };
    },

    async enrollMfaTotp({ accessToken, refreshToken, friendlyName = "GIRO Authenticator" }) {
      const client = await createUserClient(accessToken, refreshToken);
      const { data, error } = await client.auth.mfa.enroll({
        factorType: "totp",
        friendlyName,
      });
      if (error || !data)
        throw Object.assign(new Error(error?.message || "Erro ao iniciar MFA"), { status: 400 });
      return {
        factorId: data.id,
        friendlyName: data.friendly_name || friendlyName,
        qrCode: data.totp?.qr_code || "",
        secret: data.totp?.secret || "",
        uri: data.totp?.uri || "",
      };
    },

    async verifyMfaTotp({ accessToken, refreshToken, userId, factorId, code }) {
      const client = await createUserClient(accessToken, refreshToken);
      const { data, error } = await client.auth.mfa.challengeAndVerify({ factorId, code });
      if (error || !data?.access_token) {
        throw Object.assign(new Error(error?.message || "Código MFA inválido"), { status: 400 });
      }
      const user = await repo.findById("Utilizador", userId);
      if (!user || user.ativo === false)
        throw Object.assign(new Error("Conta desativada"), { status: 403 });
      return {
        user: toSafeUser(user),
        aal: "aal2",
        session: { accessToken: data.access_token, refreshToken: data.refresh_token },
      };
    },

    async unenrollMfaFactor({ accessToken, refreshToken, factorId }) {
      const client = await createUserClient(accessToken, refreshToken);
      const { error } = await client.auth.mfa.unenroll({ factorId });
      if (error) throw Object.assign(new Error(error.message), { status: 400 });
      return { ok: true };
    },

    async listPasskeys({ accessToken, refreshToken }) {
      const client = await createUserClient(accessToken, refreshToken);
      const { data, error } = await client.auth.passkey.list();
      if (error) throw Object.assign(new Error(error.message), { status: 400 });
      return { passkeys: data || [] };
    },

    async startPasskeyRegistration({ accessToken, refreshToken }) {
      const client = await createUserClient(accessToken, refreshToken);
      const { data, error } = await client.auth.passkey.startRegistration();
      if (error || !data) {
        throw Object.assign(
          new Error(error?.message || "Não foi possível iniciar registo de Passkey"),
          { status: 400 },
        );
      }
      return { challengeId: data.challenge_id, options: data.options };
    },

    async verifyPasskeyRegistration({
      accessToken,
      refreshToken,
      challengeId,
      credential,
      friendlyName,
    }) {
      const client = await createUserClient(accessToken, refreshToken);
      const { data, error } = await client.auth.passkey.verifyRegistration({
        challengeId,
        credential,
      });
      if (error || !data) {
        throw Object.assign(new Error(error?.message || "Falha ao verificar Passkey"), {
          status: 400,
        });
      }
      if (friendlyName && data.id) {
        await client.auth.passkey.update({ passkeyId: data.id, friendlyName }).catch(() => {});
      }
      return { passkey: data };
    },

    async deletePasskey({ accessToken, refreshToken, passkeyId }) {
      const client = await createUserClient(accessToken, refreshToken);
      const { error } = await client.auth.passkey.delete({ passkeyId });
      if (error) throw Object.assign(new Error(error.message), { status: 400 });
      return { ok: true };
    },

    async startPasskeyLogin() {
      const { data, error } = await supabase.auth.passkey.startAuthentication();
      if (error || !data) {
        throw Object.assign(
          new Error(error?.message || "Não foi possível iniciar login com Passkey"),
          { status: 400 },
        );
      }
      return { challengeId: data.challenge_id, options: data.options };
    },

    async verifyPasskeyLogin({ challengeId, credential }) {
      const { data, error } = await supabase.auth.passkey.verifyAuthentication({
        challengeId,
        credential,
      });
      if (error || !data?.user || !data?.session) {
        throw Object.assign(new Error(error?.message || "Autenticação com Passkey falhou"), {
          status: 401,
        });
      }
      const user = await ensureLocalUser({
        id: data.user.id,
        nome: composeFullName(data.user.user_metadata),
        email: data.user.email,
      });
      if (user.ativo === false) throw Object.assign(new Error("Conta desativada"), { status: 403 });
      return {
        user: toSafeUser(user),
        session: {
          accessToken: data.session.access_token,
          refreshToken: data.session.refresh_token,
        },
      };
    },
  };
}
