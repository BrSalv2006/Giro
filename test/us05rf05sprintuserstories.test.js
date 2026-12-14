// US05 / RF05 — Conversão de pedidos em user stories e atribuição a Sprints (persona P01, cenário C01).
// Critérios: CA5.1, CA5.2.
import { test } from "vitest";
import assert from "node:assert/strict";
import { startApp, apiJson, createUser, createPedido, listAll } from "./helpers.js";

const PEDIDOS = "/api/v1/pedidos";
const STORIES = "/api/v1/user-stories";
const SPRINTS = "/api/v1/sprints";

const storyBase = (idPedido, overrides = {}) => ({
  codigoUs: "US01",
  titulo: "Exportar relatório em PDF",
  descricao: "Como cliente, quero exportar o relatório mensal, para o partilhar com a equipa.",
  criteriosAceitacao: "Dado um relatório mensal, quando exporto, então recebo um ficheiro PDF.",
  storyPoints: 5,
  idPedido,
  ...overrides,
});

const buscarPedido = async (base, token, id) =>
  (await listAll(base, PEDIDOS, token)).find((p) => p.idPedido === id);

async function aprovar(base, token, idPedido) {
  const res = await apiJson(base, `${PEDIDOS}/${idPedido}`, {
    method: "PATCH",
    token,
    body: { estado: "APROVADO" },
  });
  assert.equal(res.status, 200, "o gestor devia conseguir aprovar o pedido");
}

async function criarStory(base, token, body) {
  const res = await apiJson(base, STORIES, { method: "POST", token, body });
  assert.equal(res.status, 201, `falha a criar a user story: ${JSON.stringify(res.body)}`);
  return res.body; // { item, warnings }
}

test("US05 #1 — pedido APROVADO converte-se numa user story ligada ao pedido", async (t) => {
  const { base } = await startApp(t);
  const cliente = await createUser(base, "P04");
  const gestor = await createUser(base, "P01");
  const pedido = await createPedido(base, cliente.token);
  const id = pedido.idPedido;
  await aprovar(base, gestor.token, id);

  const criada = await apiJson(base, STORIES, {
    method: "POST",
    token: gestor.token,
    body: storyBase(id),
  });
  assert.equal(criada.status, 201);
  assert.deepEqual(criada.body.warnings, [], "sem sprint não há avisos de capacidade");
  const story = criada.body.item;
  assert.match(story.codigoUs, /^US\d+$/);
  assert.equal(story.codigoUs, "US01");
  assert.equal(story.idPedido, id);
  assert.equal(story.titulo, "Exportar relatório em PDF");
  assert.equal(
    story.descricao,
    storyBase(id).descricao,
    "a descrição (Como/Quero/Para) devia ficar gravada tal como enviada",
  );
  assert.equal(story.criteriosAceitacao, storyBase(id).criteriosAceitacao);
  assert.equal(story.estadoTecnico, "BACKLOG");

  // Aparece na listagem de user stories.
  const stories = await listAll(base, STORIES, gestor.token);
  const guardada = stories.find((s) => s.idTarefa === story.idTarefa);
  assert.ok(guardada, "a user story devia aparecer na listagem");
  assert.equal(guardada.idPedido, id);

  // Rastreabilidade: o pedido conhece as suas user stories, e continua aprovado enquanto não entra num sprint.
  const atual = await buscarPedido(base, gestor.token, id);
  assert.ok(
    atual.userStories.some((s) => s.idTarefa === story.idTarefa),
    "o pedido devia listar a user story",
  );
  assert.equal(atual.estado, "APROVADO");
});

test("US05 #1 (validações) — user story inválida é rejeitada e só gestores a criam", async (t) => {
  const { base } = await startApp(t);
  const cliente = await createUser(base, "P04");
  const gestor = await createUser(base, "P01");
  const pedido = await createPedido(base, cliente.token);
  const id = pedido.idPedido;
  await aprovar(base, gestor.token, id);

  // Código de user story fora do formato USxx.
  for (const codigoUs of ["US", "XX01", "US-1"]) {
    const res = await apiJson(base, STORIES, {
      method: "POST",
      token: gestor.token,
      body: storyBase(id, { codigoUs }),
    });
    assert.equal(res.status, 400, `codigoUs "${codigoUs}" devia ser rejeitado`);
  }

  // Pedido em falta, com identificador inválido ou inexistente.
  const semPedido = storyBase(id);
  delete semPedido.idPedido;
  assert.equal(
    (await apiJson(base, STORIES, { method: "POST", token: gestor.token, body: semPedido })).status,
    400,
  );
  assert.equal(
    (
      await apiJson(base, STORIES, {
        method: "POST",
        token: gestor.token,
        body: storyBase("nao-e-um-uuid"),
      })
    ).status,
    400,
  );
  const inexistente = storyBase("00000000-0000-4000-8000-000000000000");
  assert.equal(
    (await apiJson(base, STORIES, { method: "POST", token: gestor.token, body: inexistente }))
      .status,
    404,
  );

  // Um cliente (P04) não cria user stories.
  const doCliente = await apiJson(base, STORIES, {
    method: "POST",
    token: cliente.token,
    body: storyBase(id),
  });
  assert.equal(doCliente.status, 403);

  assert.deepEqual(
    await listAll(base, STORIES, gestor.token),
    [],
    "nenhuma user story inválida pode ficar gravada",
  );
});

test("US05 #3 (parcial) — P03 atribui user stories a um Sprint: pedido passa a PLANEADO e avisa se excede a capacidade (a atribuição por PATCH fica pendente)", async (t) => {
  const { base } = await startApp(t);
  const cliente = await createUser(base, "P04");
  const gestor = await createUser(base, "P01");
  const dev = await createUser(base, "P03");

  const sprint = await apiJson(base, SPRINTS, {
    method: "POST",
    token: gestor.token,
    body: { numeroSprint: 1, dataInicio: "2026-11-16", dataFim: "2026-12-11", capacidadeMaxima: 8 },
  });
  assert.equal(sprint.status, 201);
  const idSprint = sprint.body.idSprint;

  const pedidoA = await createPedido(base, cliente.token, { titulo: "Pedido A" });
  const pedidoB = await createPedido(base, cliente.token, { titulo: "Pedido B" });
  const pedidoC = await createPedido(base, cliente.token, { titulo: "Pedido C" });
  for (const p of [pedidoA, pedidoB, pedidoC]) await aprovar(base, gestor.token, p.idPedido);

  // 5 pontos num sprint de capacidade 8: dentro do limite, sem aviso.
  const primeira = await criarStory(
    base,
    dev.token,
    storyBase(pedidoA.idPedido, { codigoUs: "US01", storyPoints: 5, idSprint }),
  );
  assert.deepEqual(primeira.warnings, []);
  assert.equal(primeira.item.idSprint, idSprint);
  assert.equal((await buscarPedido(base, dev.token, pedidoA.idPedido)).estado, "PLANEADO");

  // Mais 5 pontos (total 10 > 8): é criada, mas com aviso de capacidade.
  const segunda = await criarStory(
    base,
    dev.token,
    storyBase(pedidoB.idPedido, { codigoUs: "US02", storyPoints: 5, idSprint }),
  );
  assert.equal(segunda.warnings.length, 1);
  assert.match(segunda.warnings[0], /capacidade/i);
  assert.equal(segunda.item.idSprint, idSprint, "o aviso não bloqueia a atribuição");
  assert.equal((await buscarPedido(base, dev.token, pedidoB.idPedido)).estado, "PLANEADO");

  // Atribuir mais tarde uma story existente (PATCH) também passa o pedido a planeado.
  const semSprint = await criarStory(
    base,
    dev.token,
    storyBase(pedidoC.idPedido, { codigoUs: "US03", storyPoints: 2 }),
  );
  assert.equal((await buscarPedido(base, dev.token, pedidoC.idPedido)).estado, "APROVADO");
  const atribuida = await apiJson(base, `${STORIES}/${semSprint.item.idTarefa}`, {
    method: "PATCH",
    token: dev.token,
    body: { idSprint },
  });
  assert.equal(atribuida.status, 200);
  assert.equal(atribuida.body.idSprint, idSprint);
  assert.equal((await buscarPedido(base, dev.token, pedidoC.idPedido)).estado, "PLANEADO");
});

test("US05 #4 — updateSprint (roll-over BACKLOG / NEXT_SPRINT, 409 ativo) e deleteSprint", async (t) => {
  const { base } = await startApp(t);
  const cliente = await createUser(base, "P04");
  const gestor = await createUser(base, "P01");

  const s1 = await apiJson(base, SPRINTS, {
    method: "POST",
    token: gestor.token,
    body: {
      numeroSprint: 1,
      dataInicio: "2026-11-01",
      dataFim: "2026-11-15",
      estado: "ATIVO",
    },
  });
  assert.equal(s1.status, 201);

  const s2 = await apiJson(base, SPRINTS, {
    method: "POST",
    token: gestor.token,
    body: {
      numeroSprint: 2,
      dataInicio: "2026-11-16",
      dataFim: "2026-11-30",
      estado: "PLANEADO",
    },
  });
  assert.equal(s2.status, 201);

  // Segundo sprint ativo em simultâneo é rejeitado com 409.
  const duploAtivo = await apiJson(base, `${SPRINTS}/${s2.body.idSprint}`, {
    method: "PATCH",
    token: gestor.token,
    body: { estado: "ATIVO" },
  });
  assert.equal(duploAtivo.status, 409);

  const pedido1 = await createPedido(base, cliente.token, { titulo: "Story aberta" });
  const pedido2 = await createPedido(base, cliente.token, { titulo: "Story concluída" });
  await aprovar(base, gestor.token, pedido1.idPedido);
  await aprovar(base, gestor.token, pedido2.idPedido);

  const usAberta = await criarStory(
    base,
    gestor.token,
    storyBase(pedido1.idPedido, { codigoUs: "US10", idSprint: s1.body.idSprint }),
  );
  const usConcluida = await criarStory(
    base,
    gestor.token,
    storyBase(pedido2.idPedido, { codigoUs: "US11", idSprint: s1.body.idSprint }),
  );
  await apiJson(base, `${STORIES}/${usConcluida.item.idTarefa}`, {
    method: "PATCH",
    token: gestor.token,
    body: { estadoTecnico: "CONCLUIDO", tempoRegistado: 4 },
  });

  // Fechar Sprint 1 transferindo pendentes para Sprint 2 (NEXT_SPRINT).
  const fechar = await apiJson(base, `${SPRINTS}/${s1.body.idSprint}`, {
    method: "PATCH",
    token: gestor.token,
    body: {
      estado: "CONCLUIDO",
      incompletePolicy: "NEXT_SPRINT",
      targetSprintId: s2.body.idSprint,
    },
  });
  assert.equal(fechar.status, 200);
  assert.equal(fechar.body.estado, "CONCLUIDO");

  const stories = await listAll(base, STORIES, gestor.token);
  const movida = stories.find((s) => s.idTarefa === usAberta.item.idTarefa);
  const mantida = stories.find((s) => s.idTarefa === usConcluida.item.idTarefa);
  assert.equal(movida.idSprint, s2.body.idSprint);
  assert.equal(movida.estadoTecnico, "TODO");
  assert.equal(mantida.idSprint, s1.body.idSprint);

  // Eliminar Sprint 2 devolve histórias pendentes ao BACKLOG.
  const del = await apiJson(base, `${SPRINTS}/${s2.body.idSprint}`, {
    method: "DELETE",
    token: gestor.token,
  });
  assert.equal(del.status, 204);

  const aposDelete = (await listAll(base, STORIES, gestor.token)).find(
    (s) => s.idTarefa === usAberta.item.idTarefa,
  );
  assert.equal(aposDelete.idSprint, null);
  assert.equal(aposDelete.estadoTecnico, "BACKLOG");
});
