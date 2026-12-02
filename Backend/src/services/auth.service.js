import argon2 from 'argon2';
import { randomBytes } from 'node:crypto';
import { signToken } from '../security/auth.js';

export function authService(repo, env) {
  return {
    async register({ nome, email, password, papel: requestedPapel }) {
      if (await repo.findUserByEmail(email)) throw Object.assign(new Error('Email já registado'), { status: 409 });
      const papel = env.NODE_ENV === 'test' && requestedPapel ? requestedPapel : 'P04';
      const user = await repo.create('Utilizador', { nome, email, papel, ativo: true, passwordHash: await argon2.hash(password) });
      return { user: { id: user.idUtilizador ?? user.id, nome, email, papel }, token: signToken(user, env.JWT_SECRET) };
    },
    async login({ email, password }) {
      const user = await repo.findUserByEmail(email);
      if (!user || !user.passwordHash || !(await argon2.verify(user.passwordHash, password))) throw Object.assign(new Error('Credenciais inválidas'), { status: 401 });
      if (user.ativo === false) throw Object.assign(new Error('Conta desativada'), { status: 403 });
      return { user: { id: user.idUtilizador ?? user.id, nome: user.nome, email, papel: user.papel }, token: signToken(user, env.JWT_SECRET) };
    },
    async updateProfile(userId, input) {
      const existing = await repo.findById('Utilizador', userId);
      if (!existing) throw Object.assign(new Error('Utilizador não encontrado'), { status: 404 });
      if (input.email) {
        const emailOwner = await repo.findUserByEmail(input.email);
        const emailOwnerId = emailOwner?.idUtilizador ?? emailOwner?.id;
        if (emailOwner && emailOwnerId !== userId) {
          throw Object.assign(new Error('Email já registado'), { status: 409 });
        }
      }
      const updated = await repo.update('Utilizador', userId, input);
      const { passwordHash, ...safeUser } = updated;
      return {
        user: {
          id: safeUser.idUtilizador ?? safeUser.id,
          nome: safeUser.nome,
          email: safeUser.email,
          papel: safeUser.papel,
        },
      };
    },
    async createInstance(userId, { nome, descricao }) {
      const user = await repo.findById('Utilizador', userId);
      if (!user) throw Object.assign(new Error('Utilizador não encontrado'), { status: 404 });
      const codigoConvite = randomBytes(4).toString('hex').toUpperCase();
      const instancia = await repo.create('Instancia', { nome, descricao: descricao || null, codigoConvite });
      await repo.create('MembroInstancia', { idInstancia: instancia.idInstancia ?? instancia.id, idUtilizador: userId, papel: 'P05' });
      const updated = await repo.update('Utilizador', userId, { papel: 'P05' });
      return {
        instancia,
        membership: { papel: 'P05' },
        user: { id: updated.idUtilizador ?? updated.id, nome: updated.nome, email: updated.email, papel: updated.papel },
        token: signToken(updated, env.JWT_SECRET),
      };
    },
    async joinInstance(userId, codigoConvite) {
      const instances = await repo.list('Instancia', { skip: 0, take: 1000 });
      const instancia = instances.find((item) => item.codigoConvite === codigoConvite.trim().toUpperCase());
      if (!instancia) throw Object.assign(new Error('Código de convite inválido'), { status: 404 });
      const idInstancia = instancia.idInstancia ?? instancia.id;
      const memberships = await repo.list('MembroInstancia', { skip: 0, take: 1000 });
      if (memberships.some((item) => (item.idInstancia === idInstancia) && (item.idUtilizador === userId))) {
        throw Object.assign(new Error('Já pertence a esta instância'), { status: 409 });
      }
      await repo.create('MembroInstancia', { idInstancia, idUtilizador: userId, papel: 'P04' });
      const updated = await repo.findById('Utilizador', userId);
      return {
        instancia,
        membership: { papel: 'P04' },
        user: { id: updated.idUtilizador ?? updated.id, nome: updated.nome, email: updated.email, papel: 'P04' },
        token: signToken({ ...updated, papel: 'P04' }, env.JWT_SECRET),
      };
    }
  };
}
