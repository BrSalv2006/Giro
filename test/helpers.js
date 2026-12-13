import { onTestFinished } from "vitest";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { createApp } from "../src/server/app.js";
import { normalizePagination } from "../src/server/repositories/pagination.js";

process.env.NODE_ENV = "test";
process.env.DATABASE_URL = "postgresql://postgres:postgres@127.0.0.1:5432/giro_test";
process.env.SUPABASE_URL = "https://test.supabase.co";
process.env.SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
delete process.env.GEMINI_API_KEY;

export const ROLES = ["P01", "P02", "P03", "P04", "P05"];
export const TEST_JWT_SECRET = "test-supabase-hmac-secret-32-chars";

const PRIMARY_KEYS = {
  Utilizador: "idUtilizador",
  Pedido: "idPedido",
  HistoricoPedido: "idHistorico",
  Voto: "idVoto",
  Comentario: "idComentario",
  Notificacao: "idNotificacao",
  Log: "idLog",
  Sprint: "idSprint",
  RoadmapRelease: "idRelease",
  UserStory: "idTarefa",
  Dependencia: "idDependencia",
};

const b64url = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");

export function signTestToken(payload, secret = TEST_JWT_SECRET) {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url({ alg: "HS256", typ: "JWT" });
  const body = b64url({ iat: now, exp: now + 3600, ...payload });
  const sig = createHmac("sha256", secret).update(`${header}.${body}`).digest("base64url");
  return `${header}.${body}.${sig}`;
}

function verifyTestToken(token, secret = TEST_JWT_SECRET) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3) throw new Error("Malformed token");
  const [headerB64, bodyB64, sigB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, "base64url").toString());
  if (header.alg !== "HS256") throw new Error("Unsupported alg");
  const expected = createHmac("sha256", secret)
    .update(`${headerB64}.${bodyB64}`)
    .digest("base64url");
  const a = Buffer.from(sigB64);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new Error("Invalid signature");
  const claims = JSON.parse(Buffer.from(bodyB64, "base64url").toString());
  if (claims.exp && claims.exp <= Math.floor(Date.now() / 1000)) throw new Error("Token expired");
  return claims;
}

class FakeRepo {
  constructor(supabase) {
    this.supabase = supabase;
    this.store = new Map(Object.keys(PRIMARY_KEYS).map((m) => [m, []]));
  }
  _rows(model) {
    const rows = this.store.get(model);
    if (!rows) throw new Error(`Unknown model: ${model}`);
    return rows;
  }
  _hydrateUser(row) {
    if (!row) return null;
    const authUser = this.supabase?._usersById?.get(row.idUtilizador);
    const meta = authUser?.user_metadata;
    const firstName = meta?.first_name ?? row.firstName ?? "";
    const lastName = meta?.last_name ?? row.lastName ?? "";
    const nome =
      [firstName, lastName].filter(Boolean).join(" ").trim() ||
      (authUser?.email ? authUser.email.split("@")[0] : "Utilizador");
    return { ...row, firstName, lastName, email: authUser?.email ?? "", nome };
  }
  async list(model, options = {}) {
    const { skip, take } = normalizePagination(options);
    const rows = this._rows(model);
    let result;
    if (model === "Utilizador") {
      result = rows.map((u) => this._hydrateUser(u));
    } else if (model === "Pedido") {
      const users = this._rows("Utilizador").map((u) => this._hydrateUser(u));
      const votos = this._rows("Voto");
      const comentarios = this._rows("Comentario");
      const historico = this._rows("HistoricoPedido");
      const stories = this._rows("UserStory");
      result = rows.map((p) => ({
        ...p,
        autor: users.find((u) => u.idUtilizador === p.idAutor) ?? null,
        votos: votos.filter((v) => v.idPedido === p.idPedido),
        comentarios: comentarios
          .filter((c) => c.idPedido === p.idPedido)
          .map((c) => ({
            ...c,
            utilizador: users.find((u) => u.idUtilizador === c.idUtilizador) ?? null,
          })),
        historico: historico.filter((h) => h.idPedido === p.idPedido),
        userStories: stories.filter((s) => s.idPedido === p.idPedido),
      }));
    } else if (model === "UserStory") {
      const pedidos = this._rows("Pedido");
      const sprints = this._rows("Sprint");
      const users = this._rows("Utilizador").map((u) => this._hydrateUser(u));
      const releases = this._rows("RoadmapRelease");
      const deps = this._rows("Dependencia");
      result = rows.map((s) => ({
        ...s,
        pedido: pedidos.find((p) => p.idPedido === s.idPedido) ?? null,
        sprint: sprints.find((sp) => sp.idSprint === s.idSprint) ?? null,
        responsavel: users.find((u) => u.idUtilizador === s.idResponsavel) ?? null,
        release: releases.find((r) => r.idRelease === s.idRelease) ?? null,
        dependenciasOrigem: deps.filter((d) => d.idTarefaOrigem === s.idTarefa),
        dependenciasDestino: deps.filter((d) => d.idTarefaDestino === s.idTarefa),
      }));
    } else if (model === "Sprint") {
      const stories = this._rows("UserStory");
      result = [...rows]
        .sort((a, b) => Number(a.numeroSprint) - Number(b.numeroSprint))
        .map((s) => ({ ...s, userStories: stories.filter((u) => u.idSprint === s.idSprint) }));
    } else {
      result = rows.map((r) => ({ ...r }));
    }
    return result.slice(skip, skip + take);
  }
  async findById(model, id) {
    const pk = PRIMARY_KEYS[model];
    const row = this._rows(model).find((r) => r[pk] === id) ?? null;
    return model === "Utilizador" ? this._hydrateUser(row) : row;
  }
  async findUserByEmail(email) {
    const authUser = this.supabase?._usersByEmail?.get(email);
    if (!authUser) return null;
    const row = this._rows("Utilizador").find((u) => u.idUtilizador === authUser.id) ?? null;
    return this._hydrateUser(row);
  }
  async findVote(pedidoId, userId) {
    return (
      this._rows("Voto").find((v) => v.idPedido === pedidoId && v.idUtilizador === userId) ?? null
    );
  }
  async create(model, input) {
    const pk = PRIMARY_KEYS[model];
    const now = new Date().toISOString();
    const record = {
      [pk]: input[pk] ?? randomUUID(),
      ...(model === "Pedido" ? { estado: "SUBMETIDO", votosCount: 0, dataCriacao: now } : {}),
      ...(model === "UserStory" ? { estadoTecnico: "BACKLOG" } : {}),
      ...(model === "Comentario" || model === "Notificacao" ? { dataCriacao: now } : {}),
      ...(model === "HistoricoPedido" ? { dataAlteracao: now } : {}),
      ...(model === "Log" ? { dataHora: now } : {}),
      ...input,
    };
    this._rows(model).push(record);
    return { ...record };
  }
  async removeVote(id) {
    const rows = this._rows("Voto");
    const idx = rows.findIndex((v) => v.idVoto === id);
    if (idx >= 0) rows.splice(idx, 1);
  }
  async update(model, id, input) {
    const pk = PRIMARY_KEYS[model];
    const rows = this._rows(model);
    const idx = rows.findIndex((r) => r[pk] === id);
    if (idx < 0) return null;
    rows[idx] = { ...rows[idx], ...input };
    return model === "Utilizador" ? this._hydrateUser(rows[idx]) : { ...rows[idx] };
  }
  async delete(model, id) {
    const pk = PRIMARY_KEYS[model];
    const rows = this._rows(model);
    const idx = rows.findIndex((r) => r[pk] === id);
    if (idx < 0) return false;
    rows.splice(idx, 1);
    return true;
  }
}

function createFakeSupabaseAuth() {
  const usersByEmail = new Map();
  const usersById = new Map();
  const refreshTokens = new Map();
  const challenges = new Map();
  const passkeyUsers = new Map();
  let currentUserId = null;
  let currentAal = "aal1";

  const issueSession = (user, aal = "aal1") => {
    const access_token = signTestToken({ sub: user.id, email: user.email, aal });
    const refresh_token = randomUUID();
    refreshTokens.set(refresh_token, user);
    return { access_token, refresh_token };
  };

  return {
    _usersByEmail: usersByEmail,
    _usersById: usersById,
    auth: {
      async signUp({ email, password, options }) {
        if (usersByEmail.has(email)) {
          return {
            data: { user: null, session: null },
            error: { message: "User already registered" },
          };
        }
        const user = {
          id: randomUUID(),
          email,
          password,
          factors: [],
          passkeys: [],
          user_metadata: {
            first_name: options?.data?.first_name ?? email.split("@")[0],
            last_name: options?.data?.last_name ?? "",
            display_name: options?.data?.display_name ?? "",
          },
        };
        usersByEmail.set(email, user);
        usersById.set(user.id, user);
        return { data: { user, session: issueSession(user) }, error: null };
      },
      async signInWithPassword({ email, password }) {
        const user = usersByEmail.get(email);
        if (!user || user.password !== password) {
          return {
            data: { user: null, session: null },
            error: { message: "Invalid login credentials" },
          };
        }
        return { data: { user, session: issueSession(user) }, error: null };
      },
      async getClaims(token) {
        try {
          const claims = verifyTestToken(token);
          return { data: { claims }, error: null };
        } catch (err) {
          return { data: null, error: { message: err.message } };
        }
      },
      async refreshSession({ refresh_token }) {
        const user = refreshTokens.get(refresh_token);
        if (!user)
          return {
            data: { user: null, session: null },
            error: { message: "Invalid refresh token" },
          };
        refreshTokens.delete(refresh_token);
        return { data: { user, session: issueSession(user) }, error: null };
      },
      async resetPasswordForEmail() {
        return { data: {}, error: null };
      },
      async setSession({ access_token }) {
        try {
          const claims = verifyTestToken(access_token);
          currentUserId = claims.sub;
          currentAal = claims.aal || "aal1";
          return { data: { user: { id: claims.sub, email: claims.email } }, error: null };
        } catch (err) {
          return { data: { user: null }, error: { message: err.message } };
        }
      },
      async updateUser({ data } = {}) {
        if (currentUserId && data && usersById.has(currentUserId)) {
          const user = usersById.get(currentUserId);
          user.user_metadata = { ...user.user_metadata, ...data };
        }
        return { data: { user: {} }, error: null };
      },
      mfa: {
        async listFactors() {
          const user = usersById.get(currentUserId);
          const factors = user?.factors || [];
          return {
            data: { totp: factors.filter((f) => f.factor_type === "totp"), phone: [] },
            error: null,
          };
        },
        async getAuthenticatorAssuranceLevel() {
          const user = usersById.get(currentUserId);
          const hasVerified = (user?.factors || []).some((f) => f.status === "verified");
          return {
            data: { currentLevel: currentAal, nextLevel: hasVerified ? "aal2" : "aal1" },
            error: null,
          };
        },
        async enroll({ factorType, friendlyName }) {
          const user = usersById.get(currentUserId);
          if (!user) return { data: null, error: { message: "Not authenticated" } };
          const factor = {
            id: randomUUID(),
            factor_type: factorType,
            friendly_name: friendlyName || "GIRO Authenticator",
            status: "unverified",
            created_at: new Date().toISOString(),
          };
          user.factors.push(factor);
          return {
            data: {
              id: factor.id,
              friendly_name: factor.friendly_name,
              totp: {
                qr_code: "data:image/svg+xml;utf8,<svg></svg>",
                secret: "JBSWY3DPEHPK3PXP",
                uri: "otpauth://totp/GIRO",
              },
            },
            error: null,
          };
        },
        async challengeAndVerify({ factorId, code }) {
          const user = usersById.get(currentUserId);
          const factor = user?.factors.find((f) => f.id === factorId);
          if (!factor || code !== "123456") {
            return { data: null, error: { message: "Invalid TOTP code" } };
          }
          factor.status = "verified";
          const session = issueSession(user, "aal2");
          return {
            data: { access_token: session.access_token, refresh_token: session.refresh_token },
            error: null,
          };
        },
        async unenroll({ factorId }) {
          const user = usersById.get(currentUserId);
          if (!user) return { data: null, error: { message: "Not authenticated" } };
          const idx = user.factors.findIndex((f) => f.id === factorId);
          if (idx < 0) return { data: null, error: { message: "Factor not found" } };
          user.factors.splice(idx, 1);
          return { data: { id: factorId }, error: null };
        },
      },
      passkey: {
        async startRegistration() {
          const challenge_id = randomUUID();
          challenges.set(challenge_id, { type: "reg", userId: currentUserId });
          return {
            data: {
              challenge_id,
              options: { challenge: "dGVzdA", user: { id: "dGVzdA" } },
              expires_at: 9999999999,
            },
            error: null,
          };
        },
        async verifyRegistration({ challengeId, credential }) {
          const ch = challenges.get(challengeId);
          const user = ch ? usersById.get(ch.userId) : null;
          if (!user || !credential?.id)
            return { data: null, error: { message: "Invalid passkey registration" } };
          challenges.delete(challengeId);
          const pk = {
            id: randomUUID(),
            credential_id: credential.id,
            friendly_name: "",
            created_at: new Date().toISOString(),
          };
          user.passkeys.push(pk);
          passkeyUsers.set(credential.id, user.id);
          return { data: pk, error: null };
        },
        async list() {
          const user = usersById.get(currentUserId);
          return { data: user?.passkeys || [], error: null };
        },
        async update({ passkeyId, friendlyName }) {
          const user = usersById.get(currentUserId);
          const pk = user?.passkeys.find((p) => p.id === passkeyId);
          if (!pk) return { data: null, error: { message: "Not found" } };
          pk.friendly_name = friendlyName;
          return { data: pk, error: null };
        },
        async delete({ passkeyId }) {
          const user = usersById.get(currentUserId);
          if (!user) return { data: null, error: { message: "Not authenticated" } };
          const idx = user.passkeys.findIndex((p) => p.id === passkeyId);
          if (idx < 0) return { data: null, error: { message: "Not found" } };
          const [removed] = user.passkeys.splice(idx, 1);
          passkeyUsers.delete(removed.credential_id);
          return { data: null, error: null };
        },
        async startAuthentication() {
          const challenge_id = randomUUID();
          challenges.set(challenge_id, { type: "auth" });
          return {
            data: { challenge_id, options: { challenge: "dGVzdA" }, expires_at: 9999999999 },
            error: null,
          };
        },
        async verifyAuthentication({ challengeId, credential }) {
          const ch = challenges.get(challengeId);
          const userId = ch?.type === "auth" ? passkeyUsers.get(credential?.id) : null;
          const user = userId ? usersById.get(userId) : null;
          if (!user)
            return { data: { user: null, session: null }, error: { message: "Invalid passkey" } };
          challenges.delete(challengeId);
          return { data: { user, session: issueSession(user, "aal1") }, error: null };
        },
      },
    },
  };
}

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
