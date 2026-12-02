import { createApp } from '../src/app.js';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-with-at-least-32-characters';
process.env.REPOSITORY_MODE = 'memory';
// Para nenhum teste chamar a API real do Gemini (o AIAdapter cai no fallback heurístico).
delete process.env.GEMINI_API_KEY;

export const ROLES = ['P01', 'P02', 'P03', 'P04', 'P05'];

/**
 * Arranca uma instância nova da app numa porta livre e fecha-a no fim do teste.
 * Cada instância tem o seu próprio repositório em memória e o seu próprio rate limit (100 pedidos),
 * por isso usa uma por teste (ou por ficheiro) e evita ultrapassar os 100 pedidos.
 */
export async function startApp(t) {
  const app = await createApp();
  const server = app.listen(0);
  t.after(() => {
    server.close();
    server.closeAllConnections?.();
  });
  return { server, base: `http://127.0.0.1:${server.address().port}` };
}

/** Pedido HTTP em JSON. Devolve { status, body } (body é null em 204). */
export async function apiJson(base, path, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  let payload = null;
  if (text) {
    try { payload = JSON.parse(text); } catch { payload = text; }
  }
  return { status: res.status, body: payload };
}

let counter = 0;

/** Regista um utilizador com o papel indicado e devolve { id, token, email, password, papel, user }. */
export async function createUser(base, papel = 'P04', overrides = {}) {
  counter += 1;
  const email = overrides.email ?? `${papel.toLowerCase()}-${Date.now()}-${counter}@giro.test`;
  const password = overrides.password ?? 'Password123!';
  const res = await apiJson(base, '/api/v1/auth/register', {
    method: 'POST',
    body: { nome: overrides.nome ?? `Utilizador ${papel} ${counter}`, email, password, papel },
  });
  if (res.status !== 201) {
    throw new Error(`Falha a registar ${papel}: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return { id: res.body.user.id, token: res.body.token, email, password, papel, user: res.body.user };
}

/** Cria um utilizador por papel. Devolve um objeto indexado pelo papel: { P01: {...}, P02: {...}, ... }. */
export async function createRoleUsers(base, roles = ROLES) {
  const users = {};
  for (const papel of roles) users[papel] = await createUser(base, papel);
  return users;
}

/** Cria um pedido válido via HTTP (POST /pedidos) e devolve o pedido criado. */
export async function createPedido(base, token, overrides = {}) {
  const res = await apiJson(base, '/api/v1/pedidos', {
    method: 'POST',
    token,
    body: {
      titulo: 'Exportar relatório em PDF',
      descricao: 'Preciso de exportar o relatório mensal para PDF.',
      categoria: 'MELHORIA',
      tags: ['relatorios'],
      ...overrides,
    },
  });
  if (res.status !== 201) {
    throw new Error(`Falha a criar pedido: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return res.body;
}

/** GET a uma listagem (ex.: '/api/v1/pedidos'). Devolve o array de itens. */
export async function listAll(base, path, token) {
  const res = await apiJson(base, path, { token });
  if (res.status !== 200) {
    throw new Error(`Falha a listar ${path}: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return res.body;
}