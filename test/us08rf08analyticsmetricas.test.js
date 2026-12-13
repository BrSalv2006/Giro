// US08 / RF08 — Analítica e métricas (persona P02, cenário C02).
// Critérios: CA8.1, CA8.2, CA8.3, RNF-DES-01, RNF-DES-03.
import { test } from "vitest";
import assert from "node:assert/strict";
import {
  startApp,
  apiJson,
  createUser,
  createRoleUsers,
  createPedido,
  listAll,
} from "./helpers.js";

const ANALYTICS = "/api/v1/analytics";
const UUID_INEXISTENTE = "00000000-0000-4000-8000-000000000000";

test("US08 #1 (parcial) — listagens e /analytics respondem em ≤ 300 ms (Lead Time, Cycle Time e WIP: pendente)", async (t) => {
  const { base } = await startApp(t);
  const cliente = await createUser(base, "P04");
  const pm = await createUser(base, "P02");
  const admin = await createUser(base, "P05");

  // Um volume razoável de dados: 30 pedidos, 15 user stories, 1 sprint e 1 release.
  const pedidos = [];
  for (let i = 1; i <= 30; i += 1)
    pedidos.push(await createPedido(base, cliente.token, { titulo: `Pedido ${i}` }));
  for (let i = 1; i <= 15; i += 1) {
    const res = await apiJson(base, "/api/v1/user-stories", {
      method: "POST",
      token: pm.token,
      body: {
        codigoUs: `US${i}`,
        titulo: `Story ${i}`,
        descricao: "Como utilizador, quero uma funcionalidade, para ganhar tempo.",
        criteriosAceitacao: "Critérios de aceitação.",
        storyPoints: 3,
        idPedido: pedidos[i - 1].idPedido,
      },
    });
    assert.equal(res.status, 201);
  }
  const sprint = await apiJson(base, "/api/v1/sprints", {
    method: "POST",
    token: pm.token,
    body: {
      numeroSprint: 1,
      dataInicio: "2026-11-16",
      dataFim: "2026-12-11",
      capacidadeMaxima: 20,
    },
  });
  assert.equal(sprint.status, 201);
  const release = await apiJson(base, "/api/v1/roadmap", {
    method: "POST",
    token: pm.token,
    body: {
      tituloRelease: "Release 1.0",
      dataInicio: "2026-12-01",
      dataFim: "2026-12-31",
      marcoCritico: true,
    },
  });
  assert.equal(release.status, 201);

  // Mede o segundo pedido a cada rota (o primeiro serve de aquecimento).
  const alvos = [
    ["/api/v1/pedidos", cliente, 30],
    ["/api/v1/user-stories", pm, 15],
    ["/api/v1/sprints", pm, 1],
    ["/api/v1/roadmap", pm, 1],
    [ANALYTICS, admin, 0],
  ];
  for (const [rota, utilizador, minimo] of alvos) {
    await apiJson(base, rota, { token: utilizador.token });
    const inicio = performance.now();
    const res = await apiJson(base, rota, { token: utilizador.token });
    const duracao = performance.now() - inicio;
    assert.equal(res.status, 200, `${rota} devia devolver 200`);
    assert.ok(res.body.length >= minimo, `${rota} devia devolver pelo menos ${minimo} itens`);
    assert.ok(
      duracao <= 300,
      `${rota} devia responder em ≤ 300 ms, demorou ${duracao.toFixed(0)} ms`,
    );
  }
});

test("US08 #3 — só P01, P02, P03 e P05 leem /analytics; P04 recebe 403, sem token 401, e só P05 escreve", async (t) => {
  const { base } = await startApp(t);
  const utilizadores = await createRoleUsers(base);

  assert.equal((await apiJson(base, ANALYTICS)).status, 401, "sem token devia devolver 401");
  assert.equal(
    (await apiJson(base, ANALYTICS, { token: utilizadores.P04.token })).status,
    403,
    "P04 não devia ter acesso",
  );

  for (const papel of ["P01", "P02", "P03", "P05"]) {
    const res = await apiJson(base, ANALYTICS, { token: utilizadores[papel].token });
    assert.equal(res.status, 200, `${papel} devia ler /analytics`);
    assert.ok(Array.isArray(res.body), `${papel} devia receber uma lista`);
  }

  // Escrever em /analytics é só para P05.
  for (const papel of ["P01", "P02", "P03", "P04"]) {
    const { token } = utilizadores[papel];
    const criar = await apiJson(base, ANALYTICS, {
      method: "POST",
      token,
      body: { acao: "TESTE", recurso: "Teste" },
    });
    assert.equal(criar.status, 403, `${papel} não devia criar registos em /analytics`);
    const alterar = await apiJson(base, `${ANALYTICS}/${UUID_INEXISTENTE}`, {
      method: "PATCH",
      token,
      body: { acao: "X" },
    });
    assert.equal(alterar.status, 403, `${papel} não devia alterar registos em /analytics`);
    const apagar = await apiJson(base, `${ANALYTICS}/${UUID_INEXISTENTE}`, {
      method: "DELETE",
      token,
    });
    assert.equal(apagar.status, 403, `${papel} não devia apagar registos em /analytics`);
  }
});

test("US08 #4 — a paginação limita sempre take a 50 e trata valores inválidos", async (t) => {
  const { base } = await startApp(t);
  const cliente = await createUser(base, "P04");
  const admin = await createUser(base, "P05");
  for (let i = 1; i <= 55; i += 1)
    await createPedido(base, cliente.token, { titulo: `Pedido ${i}` });

  const listar = async (query) => {
    const res = await apiJson(base, `/api/v1/pedidos${query}`, { token: cliente.token });
    assert.equal(res.status, 200, `/pedidos${query} devia devolver 200`);
    return res.body;
  };

  assert.equal((await listar("")).length, 50, "por omissão devolve no máximo 50");
  assert.equal((await listar("?take=1000")).length, 50, "take acima de 50 é limitado a 50");
  assert.equal((await listar("?take=10")).length, 10);
  assert.equal((await listar("?take=-5")).length, 1, "take negativo é limitado a 1");
  assert.equal((await listar("?take=abc")).length, 50, "take inválido volta ao valor por omissão");
  assert.equal((await listar("?skip=50")).length, 5, "skip=50 devolve os 5 restantes");
  assert.equal((await listar("?skip=1000")).length, 0, "skip além do fim devolve lista vazia");

  const primeira = await listar("");
  const comSkipNegativo = await listar("?skip=-10");
  assert.equal(comSkipNegativo[0].idPedido, primeira[0].idPedido, "skip negativo é tratado como 0");

  // Páginas consecutivas não se sobrepõem e juntas cobrem tudo.
  const paginas = [
    ...(await listar("?take=20&skip=0")),
    ...(await listar("?take=20&skip=20")),
    ...(await listar("?take=20&skip=40")),
  ];
  assert.equal(paginas.length, 55);
  assert.equal(
    new Set(paginas.map((p) => p.idPedido)).size,
    55,
    "as páginas não podem repetir pedidos",
  );

  // O mesmo limite aplica-se a /analytics.
  const logs = await apiJson(base, `${ANALYTICS}?take=1000`, { token: admin.token });
  assert.equal(logs.status, 200);
  assert.ok(logs.body.length <= 50, "take acima de 50 também é limitado em /analytics");
  assert.ok((await listAll(base, ANALYTICS, admin.token)).length <= 50);
});
