import { onTestFinished } from "vitest";
import { createApp } from "../src/server/app.js";
import {
  FakeRepo,
  ROLES,
  TEST_JWT_SECRET,
  createFakeSupabaseAuth,
  signTestToken,
} from "./fakeStore.js";

export { ROLES, TEST_JWT_SECRET, signTestToken };

const reposByBase = new Map();

export async function startApp(_t) {
  const supabase = createFakeSupabaseAuth();
  const repo = new FakeRepo(supabase);
  const app = await createApp({ repo, supabase });
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  reposByBase.set(base, repo);
  onTestFinished(() => {
    reposByBase.delete(base);
    server.close();
    server.closeAllConnections?.();
  });
  return { server, base, repo, supabase };
}

export async function apiJson(base, path, { method = "GET", token, cookie, body } = {}) {
  const cookieHeader = cookie ?? (token ? `giro_access_token=${token}` : undefined);
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
      ...(cookieHeader ? { cookie: cookieHeader } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  let payload = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }
  return { status: res.status, body: payload, cookies: res.headers.getSetCookie?.() ?? [] };
}

let counter = 0;

function extractAccessToken(cookies) {
  const entry = cookies.find((c) => c.startsWith("giro_access_token="));
  if (!entry) return null;
  return entry.split(";")[0].slice("giro_access_token=".length);
}

export async function createUser(base, papel = "P04", overrides = {}) {
  counter += 1;
  const email = overrides.email ?? `${papel.toLowerCase()}-${Date.now()}-${counter}@giro.test`;
  const password = overrides.password ?? "Password123!";
  const res = await apiJson(base, "/api/v1/auth/register", {
    method: "POST",
    body: {
      firstName: overrides.firstName ?? "Utilizador",
      lastName: overrides.lastName ?? "Teste",
      email,
      password,
    },
  });
  if (res.status !== 201) {
    throw new Error(`Falha a registar ${papel}: ${res.status} ${JSON.stringify(res.body)}`);
  }
  const token = extractAccessToken(res.cookies);
  if (papel !== "P04") {
    await reposByBase.get(base).update("Utilizador", res.body.user.id, { papel });
  }
  return { id: res.body.user.id, token, email, password, papel, user: { ...res.body.user, papel } };
}

export async function createRoleUsers(base, roles = ROLES) {
  const users = {};
  for (const papel of roles) users[papel] = await createUser(base, papel);
  return users;
}

export async function createPedido(base, token, overrides = {}) {
  const res = await apiJson(base, "/api/v1/pedidos", {
    method: "POST",
    token,
    body: {
      titulo: "Exportar relatório em PDF",
      descricao: "Preciso de exportar o relatório mensal para PDF.",
      categoria: "MELHORIA",
      tags: ["relatorios"],
      ...overrides,
    },
  });
  if (res.status !== 201) {
    throw new Error(`Falha a criar pedido: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return res.body;
}

export async function listAll(base, path, token) {
  const res = await apiJson(base, path, { token });
  if (res.status !== 200) {
    throw new Error(`Falha a listar ${path}: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return res.body;
}
