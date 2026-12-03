const toSafeUser = (user) => ({
  id: user.idUtilizador,
  nome: user.nome,
  email: user.email,
  papel: user.papel,
  ativo: user.ativo,
});

export function authService(repo, env, supabase) {
  const ensureLocalUser = async ({ id, nome, email }) => {
    let user = id ? await repo.findById('Utilizador', id) : null;
    if (!user && email) user = await repo.findUserByEmail(email);
    if (!user) {
      user = await repo.create('Utilizador', {
        idUtilizador: id,
        nome: nome || email.split('@')[0],
        email,
        papel: 'P04',
        ativo: true,
        passwordHash: 'SUPABASE_AUTH',
      });
    }
    return user;
  };

  return {
    async register({ nome, email, password }) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { nome } },
      });
      if (error) {
        const isDuplicate = /already registered|already exists/i.test(error.message);
        throw Object.assign(new Error(isDuplicate ? 'Email já registado' : error.message), { status: isDuplicate ? 409 : 400 });
      }
      if (!data.user) throw Object.assign(new Error('Falha ao registar utilizador'), { status: 400 });

      const user = await ensureLocalUser({ id: data.user.id, nome, email });
      return {
        user: toSafeUser(user),
        session: data.session
          ? { accessToken: data.session.access_token, refreshToken: data.session.refresh_token }
          : null,
        requiresEmailConfirmation: !data.session,
      };
    },

    async login({ email, password }) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error || !data.user || !data.session) {
        throw Object.assign(new Error('Credenciais inválidas'), { status: 401 });
      }
      const user = await ensureLocalUser({
        id: data.user.id,
        nome: data.user.user_metadata?.nome,
        email: data.user.email ?? email,
      });
      if (user.ativo === false) throw Object.assign(new Error('Conta desativada'), { status: 403 });
      return {
        user: toSafeUser(user),
        session: { accessToken: data.session.access_token, refreshToken: data.session.refresh_token },
      };
    },

    async refresh(refreshToken) {
      if (!refreshToken) throw Object.assign(new Error('Sessão expirada'), { status: 401 });
      const { data, error } = await supabase.auth.refreshSession({ refresh_token: refreshToken });
      if (error || !data.session || !data.user) throw Object.assign(new Error('Sessão expirada'), { status: 401 });

      const user = await ensureLocalUser({
        id: data.user.id,
        nome: data.user.user_metadata?.nome,
        email: data.user.email,
      });
      if (user.ativo === false) throw Object.assign(new Error('Conta desativada'), { status: 403 });
      return {
        user: toSafeUser(user),
        session: { accessToken: data.session.access_token, refreshToken: data.session.refresh_token },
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
      if (sessionError) throw Object.assign(new Error('Link de recuperação inválido ou expirado'), { status: 401 });
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw Object.assign(new Error(error.message), { status: 400 });
      return { ok: true };
    },

    async me(userId) {
      const user = await repo.findById('Utilizador', userId);
      if (!user || user.ativo === false) throw Object.assign(new Error('Conta desativada'), { status: 403 });
      return { user: toSafeUser(user) };
    },
  };
}
