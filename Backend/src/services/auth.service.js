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
      const memberships = await repo.list('MembroInstancia', { skip: 0, take: 1000 });
      const approved = memberships.filter((item) =>
        item.idUtilizador === (user.idUtilizador ?? user.id) && item.estado === 'APROVADO'
      );
      const activeMembership = approved[0] || null;
      let activeInstance = null;
      if (activeMembership) {
        activeInstance = await repo.findById('Instancia', activeMembership.idInstancia);
      }
      const activeRole = activeMembership?.papel || 'P04';
      const responseUser = { id: user.idUtilizador ?? user.id, nome: user.nome, email, papel: activeRole, globalPapel: user.papel };
      return {
        user: responseUser,
        activeInstance,
        activeRole,
        token: signToken({ ...user, papel: activeRole }, env.JWT_SECRET),
      };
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
      if (!user) throw Object.assign(new Error('Sessão inválida. Inicie sessão novamente.'), { status: 401 });
      const codigoConvite = randomBytes(4).toString('hex').toUpperCase();
      const instancia = await repo.create('Instancia', { nome, descricao: descricao || null, codigoConvite });
      await repo.create('MembroInstancia', { idInstancia: instancia.idInstancia ?? instancia.id, idUtilizador: userId, papel: 'P05', estado: 'APROVADO' });
      const updated = user;
      return {
        instancia,
        membership: { papel: 'P05' },
        user: { id: updated.idUtilizador ?? updated.id, nome: updated.nome, email: updated.email, papel: 'P05', globalPapel: 'P04' },
        token: signToken({ ...updated, papel: 'P05' }, env.JWT_SECRET),
      };
    },
    async lookupInstanceByName(nomeEmpresa) {
      const instances = await repo.list('Instancia', { skip: 0, take: 1000 });
      const query = nomeEmpresa.trim().toLocaleLowerCase('pt-PT');
      const matches = instances
        .filter((item) => String(item.nome || '').toLocaleLowerCase('pt-PT').includes(query))
        .map((item) => ({
          id: item.idInstancia ?? item.id,
          nome: item.nome,
          descricao: item.descricao,
          codigoConvite: item.codigoConvite,
        }));
      if (matches.length === 0) throw Object.assign(new Error('Nenhum tenant encontrado com esse nome'), { status: 404 });
      return matches;
    },
    async requestInstanceJoin(userId, tenantId) {
      const instancia = await repo.findById('Instancia', tenantId);
      if (!instancia) throw Object.assign(new Error('Tenant não encontrado'), { status: 404 });
      const idInstancia = instancia.idInstancia ?? instancia.id;
      const memberships = await repo.list('MembroInstancia', { skip: 0, take: 1000 });
      const existing = memberships.find((item) => (item.idInstancia === idInstancia) && (item.idUtilizador === userId));
      if (existing) {
        if (existing.estado === 'PENDENTE') throw Object.assign(new Error('Já existe um pedido pendente para esta instância'), { status: 409 });
        if (existing.estado === 'APROVADO') throw Object.assign(new Error('Já pertence a esta instância'), { status: 409 });
      }
      const pedido = await repo.create('MembroInstancia', { idInstancia, idUtilizador: userId, papel: 'P04', estado: 'PENDENTE' });
      const updatedMemberships = await repo.list('MembroInstancia', { skip: 0, take: 1000 });
      const requester = await repo.findById('Utilizador', userId);
      const admins = updatedMemberships.filter((item) =>
        item.idInstancia === idInstancia && item.papel === 'P05' && item.estado === 'APROVADO'
      );
      for (const admin of admins) {
        await repo.create('Notificacao', {
          tipo: 'ALERTA',
          mensagem: `${requester?.nome || 'Um utilizador'} pediu para entrar na instância ${instancia.nome}.`,
          idUtilizador: admin.idUtilizador ?? admin.id,
          idPedido: null,
        });
      }
      return {
        instancia,
        pedido: { id: pedido.idMembro ?? pedido.id, estado: 'PENDENTE' },
        status: 'PENDENTE',
      };
    },
    async listInstanceRequests(actorId, instanceId) {
      const memberships = await repo.list('MembroInstancia', { skip: 0, take: 1000 });
      const isAdmin = memberships.some((item) =>
        item.idInstancia === instanceId && item.idUtilizador === actorId && item.papel === 'P05' && item.estado === 'APROVADO'
      );
      if (!isAdmin) throw Object.assign(new Error('Permissão insuficiente'), { status: 403 });
      const pending = memberships.filter((item) => item.idInstancia === instanceId && item.estado === 'PENDENTE');
      return Promise.all(pending.map(async (item) => {
        const user = await repo.findById('Utilizador', item.idUtilizador);
        return {
          id: item.idMembro ?? item.id,
          userId: item.idUtilizador,
          nome: user?.nome || 'Utilizador',
          email: user?.email || '',
          papel: item.papel,
          estado: item.estado,
        };
      }));
    },
    async reviewInstanceRequest(actorId, instanceId, memberId, estado) {
      const memberships = await repo.list('MembroInstancia', { skip: 0, take: 1000 });
      const adminMembership = memberships.find((item) =>
        item.idInstancia === instanceId && item.idUtilizador === actorId && item.papel === 'P05' && item.estado === 'APROVADO'
      );
      if (!adminMembership) throw Object.assign(new Error('Permissão insuficiente'), { status: 403 });
      const pedido = memberships.find((item) => (item.idMembro ?? item.id) === memberId && item.idInstancia === instanceId);
      if (!pedido) throw Object.assign(new Error('Pedido não encontrado'), { status: 404 });
      if (pedido.estado !== 'PENDENTE') throw Object.assign(new Error('Pedido já foi analisado'), { status: 409 });
      const updated = await repo.update('MembroInstancia', memberId, { estado });
      return { pedido: updated };
    }
  };
}
