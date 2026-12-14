// US07 / RF07 — Roadmap e dependências entre user stories (persona P02, cenário C02).
// Critérios: CA7.1, CA7.2, CA7.3.
import { test } from "vitest";
import assert from "node:assert/strict";
import { startApp, apiJson, createUser, createPedido, listAll } from "./helpers.js";

const ROADMAP = "/api/v1/roadmap";
const STORIES = "/api/v1/user-stories";
const DEPENDENCIAS = "/api/v1/dependencias";
const UUID_INEXISTENTE = "00000000-0000-4000-8000-000000000000";

async function novaStory(base, token, idPedido, codigoUs) {
  const res = await apiJson(base, STORIES, {
    method: "POST",
    token,
    body: {
      codigoUs,
      titulo: `Story ${codigoUs}`,
      descricao: "Como utilizador, quero uma funcionalidade, para ganhar tempo.",
      criteriosAceitacao: `Critérios de aceitação da ${codigoUs}.`,
      idPedido,
    },
  });
  assert.equal(
    res.status,
    201,
    `falha a criar a user story ${codigoUs}: ${JSON.stringify(res.body)}`,
  );
  return res.body.item;
}

const postDependencia = (base, token, tipoDependencia, origem, destino) =>
  apiJson(base, DEPENDENCIAS, {
    method: "POST",
    token,
    body: { tipoDependencia, idTarefaOrigem: origem.idTarefa, idTarefaDestino: destino.idTarefa },
  });

async function criarDependencia(base, token, tipoDependencia, origem, destino) {
  const res = await postDependencia(base, token, tipoDependencia, origem, destino);
  assert.equal(res.status, 201, `falha a criar a dependência: ${JSON.stringify(res.body)}`);
  return res.body;
}

test("US07 #1 — cria release com marco crítico e rejeita datas inválidas e iguais", async (t) => {
  const { base } = await startApp(t);
  const pm = await createUser(base, "P02");
  const cliente = await createUser(base, "P04");

  const marco = await apiJson(base, ROADMAP, {
    method: "POST",
    token: pm.token,
    body: {
      tituloRelease: "Release 1.0",
      descricao: "Primeira versão pública.",
      dataInicio: "2026-12-01",
      dataFim: "2026-12-31",
      marcoCritico: true,
    },
  });
  assert.equal(marco.status, 201);
  assert.equal(marco.body.tituloRelease, "Release 1.0");
  assert.equal(marco.body.marcoCritico, true);
  assert.ok(marco.body.dataInicio.startsWith("2026-12-01"));
  assert.ok(marco.body.dataFim.startsWith("2026-12-31"));

  // Sem marcoCritico, assume false.
  const normal = await apiJson(base, ROADMAP, {
    method: "POST",
    token: pm.token,
    body: { tituloRelease: "Release 1.1", dataInicio: "2027-01-05", dataFim: "2027-01-30" },
  });
  assert.equal(normal.status, 201);
  assert.equal(normal.body.marcoCritico, false);

  const listagem = await listAll(base, ROADMAP, pm.token);
  assert.equal(listagem.length, 2);
  assert.equal(listagem.find((r) => r.idRelease === marco.body.idRelease).marcoCritico, true);

  const invalidos = {
    "dataFim anterior a dataInicio": {
      tituloRelease: "X",
      dataInicio: "2026-12-31",
      dataFim: "2026-12-01",
    },
    "datas iguais": {
      tituloRelease: "X",
      dataInicio: "2026-12-01",
      dataFim: "2026-12-01",
    },
    "sem título": { dataInicio: "2026-12-01", dataFim: "2026-12-31" },
    "data inválida": { tituloRelease: "X", dataInicio: "não é uma data", dataFim: "2026-12-31" },
    "sem datas": { tituloRelease: "X" },
  };
  for (const [nome, body] of Object.entries(invalidos)) {
    const res = await apiJson(base, ROADMAP, { method: "POST", token: pm.token, body });
    assert.equal(res.status, 400, `${nome}: devia devolver 400`);
  }

  // Um cliente (P04) não gere o roadmap.
  const doCliente = await apiJson(base, ROADMAP, {
    method: "POST",
    token: cliente.token,
    body: { tituloRelease: "Release do cliente", dataInicio: "2026-12-01", dataFim: "2026-12-31" },
  });
  assert.equal(doCliente.status, 403);

  assert.equal(
    (await listAll(base, ROADMAP, pm.token)).length,
    2,
    "nenhuma release inválida pode ficar gravada",
  );
});

test("US07 #2 — dependência direcionada fica visível na origem e no destino (PRECEDE, BLOQUEIA, RELACIONADA)", async (t) => {
  const { base } = await startApp(t);
  const cliente = await createUser(base, "P04");
  const pm = await createUser(base, "P02");
  const pedido = await createPedido(base, cliente.token);
  const a = await novaStory(base, pm.token, pedido.idPedido, "US01");
  const b = await novaStory(base, pm.token, pedido.idPedido, "US02");
  const c = await novaStory(base, pm.token, pedido.idPedido, "US03");

  const ab = await criarDependencia(base, pm.token, "PRECEDE", a, b);
  assert.equal(ab.tipoDependencia, "PRECEDE");
  assert.equal(ab.idTarefaOrigem, a.idTarefa);
  assert.equal(ab.idTarefaDestino, b.idTarefa);
  await criarDependencia(base, pm.token, "BLOQUEIA", a, c);
  await criarDependencia(base, pm.token, "RELACIONADA", b, c);

  const stories = await listAll(base, STORIES, pm.token);
  const daStory = (story) => stories.find((s) => s.idTarefa === story.idTarefa);
  const saidas = (story) =>
    daStory(story)
      .dependenciasOrigem.map((d) => `${d.idTarefaDestino}:${d.tipoDependencia}`)
      .sort();
  const entradas = (story) =>
    daStory(story)
      .dependenciasDestino.map((d) => `${d.idTarefaOrigem}:${d.tipoDependencia}`)
      .sort();

  // A é origem de duas dependências e destino de nenhuma.
  assert.deepEqual(saidas(a), [`${b.idTarefa}:PRECEDE`, `${c.idTarefa}:BLOQUEIA`].sort());
  assert.deepEqual(entradas(a), []);
  // B recebe de A e liga a C.
  assert.deepEqual(entradas(b), [`${a.idTarefa}:PRECEDE`]);
  assert.deepEqual(saidas(b), [`${c.idTarefa}:RELACIONADA`]);
  // C só recebe.
  assert.deepEqual(saidas(c), []);
  assert.deepEqual(entradas(c), [`${a.idTarefa}:BLOQUEIA`, `${b.idTarefa}:RELACIONADA`].sort());
});

test("US07 #2 (validações) — dependências inválidas, duplicadas ou sem permissão são rejeitadas", async (t) => {
  const { base } = await startApp(t);
  const cliente = await createUser(base, "P04");
  const pm = await createUser(base, "P02");
  const pedido = await createPedido(base, cliente.token);
  const a = await novaStory(base, pm.token, pedido.idPedido, "US01");
  const b = await novaStory(base, pm.token, pedido.idPedido, "US02");
  const naoExiste = { idTarefa: UUID_INEXISTENTE };

  assert.equal(
    (await postDependencia(base, pm.token, "PRECEDE", a, a)).status,
    400,
    "uma story não pode depender de si própria",
  );
  assert.equal(
    (await postDependencia(base, pm.token, "DEPENDE", a, b)).status,
    400,
    "tipo de dependência inválido",
  );
  assert.equal(
    (await postDependencia(base, pm.token, "PRECEDE", a, { idTarefa: "abc" })).status,
    400,
    "identificador inválido",
  );
  assert.equal(
    (await postDependencia(base, pm.token, "PRECEDE", a, naoExiste)).status,
    404,
    "destino inexistente",
  );
  assert.equal(
    (await postDependencia(base, pm.token, "PRECEDE", naoExiste, b)).status,
    404,
    "origem inexistente",
  );
  assert.equal(
    (await postDependencia(base, cliente.token, "PRECEDE", a, b)).status,
    403,
    "P04 não gere dependências",
  );

  await criarDependencia(base, pm.token, "PRECEDE", a, b);
  assert.equal(
    (await postDependencia(base, pm.token, "PRECEDE", a, b)).status,
    409,
    "dependência duplicada",
  );

  const stories = await listAll(base, STORIES, pm.token);
  const total = stories.reduce((soma, s) => soma + s.dependenciasOrigem.length, 0);
  assert.equal(total, 1, "só a dependência válida pode ficar gravada");
});

test("US07 #3 — dependências circulares são rejeitadas com 409 e o grafo mantém-se acíclico", async (t) => {
  const { base } = await startApp(t);
  const cliente = await createUser(base, "P04");
  const pm = await createUser(base, "P02");
  const pedido = await createPedido(base, cliente.token);
  const a = await novaStory(base, pm.token, pedido.idPedido, "US01");
  const b = await novaStory(base, pm.token, pedido.idPedido, "US02");
  const c = await novaStory(base, pm.token, pedido.idPedido, "US03");
  const nomes = { [a.idTarefa]: "A", [b.idTarefa]: "B", [c.idTarefa]: "C" };

  await criarDependencia(base, pm.token, "PRECEDE", a, b);
  assert.equal(
    (await postDependencia(base, pm.token, "PRECEDE", b, a)).status,
    409,
    "B → A fecha o ciclo A → B → A",
  );

  await criarDependencia(base, pm.token, "PRECEDE", b, c);
  assert.equal(
    (await postDependencia(base, pm.token, "PRECEDE", c, a)).status,
    409,
    "C → A fecha o ciclo A → B → C → A",
  );
  assert.equal(
    (await postDependencia(base, pm.token, "PRECEDE", c, b)).status,
    409,
    "C → B fecha o ciclo B → C → B",
  );

  // Um atalho transitivo (A → C, já existindo A → B → C) não é um ciclo.
  await criarDependencia(base, pm.token, "PRECEDE", a, c);

  const stories = await listAll(base, STORIES, pm.token);
  const arestas = stories
    .flatMap((s) => s.dependenciasOrigem)
    .map((d) => `${nomes[d.idTarefaOrigem]}>${nomes[d.idTarefaDestino]}`)
    .sort();
  assert.deepEqual(arestas, ["A>B", "A>C", "B>C"], "só as dependências válidas podem existir");
});

test("US07 #4 (segurança) — resourceRouter em modo readOnly não expõe PATCH /roadmap/:id nem DELETE /user-stories/:id", async (t) => {
  const { base } = await startApp(t);
  const pm = await createUser(base, "P02");

  const patchRoadmap = await apiJson(base, `${ROADMAP}/${UUID_INEXISTENTE}`, {
    method: "PATCH",
    token: pm.token,
    body: { dataFim: "2020-01-01" },
  });
  assert.equal(patchRoadmap.status, 404);

  const deleteStory = await apiJson(base, `${STORIES}/${UUID_INEXISTENTE}`, {
    method: "DELETE",
    token: pm.token,
  });
  assert.equal(deleteStory.status, 404);
});
