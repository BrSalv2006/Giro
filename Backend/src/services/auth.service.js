import argon2 from 'argon2';
import { signToken } from '../security/auth.js';

const toSafeUser = (user) => ({
  id: user.idUtilizador ?? user.id,
  nome: user.nome,
  email: user.email,
  papel: user.papel,
  ativo: user.ativo ?? true,
});

export function authService(repo, env, supabase = null) {
  const ensureLocalUser = async ({ id, nome, email }) => {
    let user = id ? await repo.findById('Utilizador', id) : null;
    if (!user && email) user = await repo.findUserByEmail(email);
    if (!user) {
      user = await repo.create('Utilizador', {
        ...(id ? { idUtilizador: id } : {}),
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
    async register({ nome, email, password, papel = 'P04' }) {
      const assignedRole = env.NODE_ENV === 'test' ? papel : 'P04';

      if (supabase) {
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
      }

      if (await repo.findUserByEmail(email)) throw Object.assign(new Error('Email já registado'), { status: 409 });
      const user = await repo.create('Utilizador', {
        nome,
        email,
        papel: assignedRole,
        ativo: true,
        passwordHash: await argon2.hash(password),
      });
      const token = signToken(user, env.JWT_SECRET);
      return { user: toSafeUser(user), token, session: { accessToken: token } };
    },

    async login({ email, password }) {
      if (supabase) {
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
      }

      const user = await repo.findUserByEmail(email);
      if (!user || !user.passwordHash || !(await argon2.verify(user.passwordHash, password))) {
        throw Object.assign(new Error('Credenciais inválidas'), { status: 401 });
      }
      if (user.ativo === false) throw Object.assign(new Error('Conta desativada'), { status: 403 });
      const token = signToken(user, env.JWT_SECRET);
      return { user: toSafeUser(user), token, session: { accessToken: token } };
    },

    async refresh(refreshToken) {
      if (!supabase || !refreshToken) throw Object.assign(new Error('Sessão expirada'), { status: 401 });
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
      if (!supabase) return { ok: true };
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${env.FRONTEND_ORIGIN}/redefinir-senha`,
      });
      if (error) throw Object.assign(new Error(error.message), { status: 400 });
      return { ok: true };
    },

    async resetPassword({ accessToken, refreshToken, password }) {
      if (!supabase) return { ok: true };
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
