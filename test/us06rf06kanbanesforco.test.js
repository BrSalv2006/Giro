// US06 / RF06 — Kanban: conclusão de user stories com registo de esforço e dependências (persona P03, cenário C03).
// Critérios: CA6.1, CA6.2.
import { test } from "vitest";
import assert from "node:assert/strict";
import { startApp, apiJson, createUser, createPedido, listAll } from "./helpers.js";

const STORIES = "/api/v1/user-stories";
const DEPENDENCIAS = "/api/v1/dependencias";

async function novaStory(base, token, idPedido, codigoUs, overrides = {}) {
  const res = await apiJson(base, STORIES, {
    method: "POST",
    token,
    body: {
      codigoUs,
      titulo: `Story ${codigoUs}`,
      descricao: "Como utilizador, quero uma funcionalidade, para ganhar tempo.",
      criteriosAceitacao: `Critérios de aceitação da ${codigoUs}.`,
      storyPoints: 3,
      idPedido,
      ...overrides,
    },
  });
  assert.equal(
    res.status,
    201,
    `falha a criar a user story ${codigoUs}: ${JSON.stringify(res.body)}`,
  );
  return res.body.item;
}

const atualizar = (base, token, story, body) =>
  apiJson(base, `${STORIES}/${story.idTarefa}`, { method: "PATCH", token, body });

const buscarStory = async (base, token, idTarefa) =>
  (await listAll(base, STORIES, token)).find((s) => s.idTarefa === idTarefa);

async function criarDependencia(base, token, tipoDependencia, origem, destino) {
  const res = await apiJson(base, DEPENDENCIAS, {
    method: "POST",
    token,
    body: { tipoDependencia, idTarefaOrigem: origem.idTarefa, idTarefaDestino: destino.idTarefa },
  });
  assert.equal(res.status, 201, `falha a criar a dependência: ${JSON.stringify(res.body)}`);
  return res.body;
}

test("US06 #1 — concluir com tempoRegistado > 0 grava o estado e o esforço", async (t) => {
  const { base } = await startApp(t);
  const cliente = await createUser(base, "P04");
  const dev = await createUser(base, "P03");
  const pedido = await createPedido(base, cliente.token);

  // Esforço enviado no mesmo pedido que conclui a story.
  const story = await novaStory(base, dev.token, pedido.idPedido, "US01");
  const emProgresso = await atualizar(base, dev.token, story, { estadoTecnico: "EM_PROGRESSO" });
  assert.equal(emProgresso.status, 200);
  assert.equal(emProgresso.body.estadoTecnico, "EM_PROGRESSO");

  const concluida = await atualizar(base, dev.token, story, {
    estadoTecnico: "CONCLUIDO",
    tempoRegistado: 6,
  });
  assert.equal(concluida.status, 200);
  assert.equal(concluida.body.estadoTecnico, "CONCLUIDO");
  assert.equal(concluida.body.tempoRegistado, 6);

  const guardada = await buscarStory(base, dev.token, story.idTarefa);
  assert.equal(guardada.estadoTecnico, "CONCLUIDO");
  assert.equal(guardada.tempoRegistado, 6);

  // Esforço registado antes: concluir sem voltar a enviá-lo é aceite e mantém o valor.
  const outra = await novaStory(base, dev.token, pedido.idPedido, "US02");
  assert.equal((await atualizar(base, dev.token, outra, { tempoRegistado: 4 })).status, 200);
  const concluidaDepois = await atualizar(base, dev.token, outra, { estadoTecnico: "CONCLUIDO" });
  assert.equal(concluidaDepois.status, 200);
  assert.equal(concluidaDepois.body.estadoTecnico, "CONCLUIDO");
  assert.equal(concluidaDepois.body.tempoRegistado, 4);
});

test("US06 #2 — concluir com tempoRegistado <= 0, negativo ou em falta devolve 400", async (t) => {
  const { base } = await startApp(t);
  const cliente = await createUser(base, "P04");
  const dev = await createUser(base, "P03");
  const pedido = await createPedido(base, cliente.token);
  const story = await novaStory(base, dev.token, pedido.idPedido, "US01");

  const tentativas = {
    "sem tempoRegistado": { estadoTecnico: "CONCLUIDO" },
    "tempoRegistado = 0": { estadoTecnico: "CONCLUIDO", tempoRegistado: 0 },
    "tempoRegistado negativo": { estadoTecnico: "CONCLUIDO", tempoRegistado: -3 },
    "tempoRegistado não inteiro": { estadoTecnico: "CONCLUIDO", tempoRegistado: 1.5 },
  };
  for (const [nome, body] of Object.entries(tentativas)) {
    const res = await atualizar(base, dev.token, story, body);
    assert.equal(res.status, 400, `${nome}: devia devolver 400`);
  }

  const guardada = await buscarStory(base, dev.token, story.idTarefa);
  assert.notEqual(
    guardada.estadoTecnico,
    "CONCLUIDO",
    "a story não pode ficar concluída sem esforço válido",
  );
  assert.ok(!(guardada.tempoRegistado > 0), "nenhum esforço inválido pode ficar gravado");
});

// bug conhecido, alteração pendente
test("US06 #2 (extra) — concluir com tempoRegistado: null não pode apagar o esforço já registado", async (t) => {
  const { base } = await startApp(t);
  const cliente = await createUser(base, "P04");
  const dev = await createUser(base, "P03");
  const pedido = await createPedido(base, cliente.token);
  const story = await novaStory(base, dev.token, pedido.idPedido, "US01");
  assert.equal((await atualizar(base, dev.token, story, { tempoRegistado: 5 })).status, 200);

  const res = await atualizar(base, dev.token, story, {
    estadoTecnico: "CONCLUIDO",
    tempoRegistado: null,
  });
  assert.equal(res.status, 400, "tempoRegistado null ao concluir devia ser rejeitado");

  const guardada = await buscarStory(base, dev.token, story.idTarefa);
  assert.equal(guardada.tempoRegistado, 5, "o esforço registado não pode ser apagado");
  assert.notEqual(guardada.estadoTecnico, "CONCLUIDO");

  assert.equal(
    (await atualizar(base, dev.token, story, { estadoTecnico: "CONCLUIDO" })).status,
    200,
  );
  assert.equal(
    (await atualizar(base, dev.token, story, { tempoRegistado: 0 })).status,
    400,
    "story já concluída não pode zerar o esforço",
  );
  assert.equal((await buscarStory(base, dev.token, story.idTarefa)).tempoRegistado, 5);
});

test("US06 #3 (parcial) — dependência aberta bloqueia a conclusão com 409 (a mensagem do 409 não traz idPedido nem critérios: pendente)", async (t) => {
  const { base } = await startApp(t);
  const cliente = await createUser(base, "P04");
  const dev = await createUser(base, "P03");
  const pedido = await createPedido(base, cliente.token);
  const origem = await novaStory(base, dev.token, pedido.idPedido, "US01");
  const destino = await novaStory(base, dev.token, pedido.idPedido, "US02");
  await criarDependencia(base, dev.token, "PRECEDE", origem, destino);

  // A origem ainda não está concluída: o destino não pode concluir.
  const bloqueada = await atualizar(base, dev.token, destino, {
    estadoTecnico: "CONCLUIDO",
    tempoRegistado: 3,
  });
  assert.equal(bloqueada.status, 409);
  assert.equal(typeof bloqueada.body.error, "string");

  // O bloqueio é visível na user story, com o pedido de origem e o critério de aceitação (DoD).
  const naListagem = await buscarStory(base, dev.token, destino.idTarefa);
  assert.notEqual(naListagem.estadoTecnico, "CONCLUIDO");
  assert.equal(naListagem.idPedido, pedido.idPedido);
  assert.equal(naListagem.criteriosAceitacao, `Critérios de aceitação da US02.`);
  assert.ok(
    naListagem.dependenciasDestino.some((d) => d.idTarefaOrigem === origem.idTarefa),
    "a user story devia expor a dependência que a bloqueia",
  );

  // Concluída a origem, o destino já pode concluir.
  const origemConcluida = await atualizar(base, dev.token, origem, {
    estadoTecnico: "CONCLUIDO",
    tempoRegistado: 2,
  });
  assert.equal(origemConcluida.status, 200);
  const destinoConcluido = await atualizar(base, dev.token, destino, {
    estadoTecnico: "CONCLUIDO",
    tempoRegistado: 3,
  });
  assert.equal(destinoConcluido.status, 200);
  assert.equal(destinoConcluido.body.estadoTecnico, "CONCLUIDO");
});

test("US06 #3 (tipos) — BLOQUEIA também bloqueia a conclusão; RELACIONADA não", async (t) => {
  const { base } = await startApp(t);
  const cliente = await createUser(base, "P04");
  const dev = await createUser(base, "P03");
  const pedido = await createPedido(base, cliente.token);
  const a = await novaStory(base, dev.token, pedido.idPedido, "US01");
  const b = await novaStory(base, dev.token, pedido.idPedido, "US02");
  const c = await novaStory(base, dev.token, pedido.idPedido, "US03");
  const d = await novaStory(base, dev.token, pedido.idPedido, "US04");
  await criarDependencia(base, dev.token, "BLOQUEIA", a, b);
  await criarDependencia(base, dev.token, "RELACIONADA", c, d);

  const bloqueada = await atualizar(base, dev.token, b, {
    estadoTecnico: "CONCLUIDO",
    tempoRegistado: 1,
  });
  assert.equal(bloqueada.status, 409, "uma dependência BLOQUEIA aberta devia impedir a conclusão");

  const relacionada = await atualizar(base, dev.token, d, {
    estadoTecnico: "CONCLUIDO",
    tempoRegistado: 1,
  });
  assert.equal(
    relacionada.status,
    200,
    "uma dependência RELACIONADA não devia impedir a conclusão",
  );
});
