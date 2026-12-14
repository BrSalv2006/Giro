// US03 / RF03 — Interação com pedidos: votos, comentários e notificações (persona P04, cenário C04).
// Critérios: CA3.1, CA3.2, CA3.3, RNF-SEG-03, RNF-SEG-04.
import { test } from "vitest";
import assert from "node:assert/strict";
import { startApp, apiJson, createUser, createPedido, listAll } from "./helpers.js";

const PEDIDOS = "/api/v1/pedidos";
const NOTIFICACOES = "/api/v1/notifications"; // o router genérico devolve as notificações de todos os utilizadores

const buscarPedido = async (base, token, id) =>
  (await listAll(base, PEDIDOS, token)).find((p) => p.idPedido === id);

const notificacoesDoPedido = async (base, token, idPedido, tipo) =>
  (await listAll(base, NOTIFICACOES, token)).filter(
    (n) => n.idPedido === idPedido && n.tipo === tipo,
  );

const contarDe = (notificacoes, idUtilizador) =>
  notificacoes.filter((n) => n.idUtilizador === idUtilizador).length;

test("US03 #1 — voto único por utilizador e pedido; votar de novo remove o voto sem duplicar", async (t) => {
  const { base } = await startApp(t);
  const a = await createUser(base, "P04");
  const b = await createUser(base, "P04");
  const pedido = await createPedido(base, a.token);
  const id = pedido.idPedido;

  const votar = async (utilizador, idPedido = id) => {
    const res = await apiJson(base, `${PEDIDOS}/${idPedido}/votos`, {
      method: "POST",
      token: utilizador.token,
    });
    assert.ok([200, 201].includes(res.status), `estado HTTP inesperado: ${res.status}`);
    return res;
  };
  const votosAtuais = async () => (await buscarPedido(base, a.token, id)).votos;

  assert.equal((await votar(a)).body.voted, true);
  let votos = await votosAtuais();
  assert.equal(votos.length, 1);
  assert.equal(votos[0].idUtilizador, a.id);

  // Votar outra vez é um toggle: remove o voto, não cria um segundo.
  assert.equal((await votar(a)).body.voted, false);
  assert.equal((await votosAtuais()).length, 0);

  assert.equal((await votar(a)).body.voted, true);
  assert.equal((await votosAtuais()).length, 1);

  // Outro utilizador conta como voto distinto.
  assert.equal((await votar(b)).body.voted, true);
  votos = await votosAtuais();
  assert.equal(votos.length, 2);
  assert.deepEqual(votos.map((v) => v.idUtilizador).sort(), [a.id, b.id].sort());

  // Pedido inexistente.
  const inexistente = await apiJson(base, `${PEDIDOS}/00000000-0000-4000-8000-000000000000/votos`, {
    method: "POST",
    token: a.token,
  });
  assert.equal(inexistente.status, 404);
});

test("US03 #2 (parcial) — comentário vazio devolve 400 e o conteúdo é sanitizado (a ordem cronológica fica pendente)", async (t) => {
  const { base } = await startApp(t);
  const autor = await createUser(base, "P04");
  const comentador = await createUser(base, "P04");
  const pedido = await createPedido(base, autor.token);
  const id = pedido.idPedido;
  const url = `${PEDIDOS}/${id}/comentarios`;

  for (const body of [{ conteudo: "" }, { conteudo: "   " }, {}]) {
    const res = await apiJson(base, url, { method: "POST", token: comentador.token, body });
    assert.equal(res.status, 400, `${JSON.stringify(body)} devia ser rejeitado com 400`);
  }

  const res = await apiJson(base, url, {
    method: "POST",
    token: comentador.token,
    body: { conteudo: "Boa ideia <script>alert(1)</script> mesmo!" },
  });
  assert.equal(res.status, 201);
  assert.ok(res.body.conteudo.includes("Boa ideia"), "o texto legítimo devia ser mantido");
  assert.ok(!res.body.conteudo.includes("<script"), "a tag <script> devia ser removida");
  assert.ok(!res.body.conteudo.includes("alert(1)"), "o corpo do <script> devia ser removido");

  const atual = await buscarPedido(base, autor.token, id);
  assert.equal(atual.comentarios.length, 1, "só o comentário válido devia ficar gravado");
  assert.equal(atual.comentarios[0].conteudo, res.body.conteudo);
  assert.equal(atual.comentarios[0].idUtilizador, comentador.id);
});

test("US03 #3 — mudança de estado notifica autor e votantes, uma só vez cada", async (t) => {
  const { base } = await startApp(t);
  const autor = await createUser(base, "P04");
  const votante1 = await createUser(base, "P04");
  const votante2 = await createUser(base, "P04");
  const gestor = await createUser(base, "P01");
  const pedido = await createPedido(base, autor.token);
  const id = pedido.idPedido;
  const url = `${PEDIDOS}/${id}`;

  // O autor vota no próprio pedido: continua a receber uma única notificação.
  for (const utilizador of [autor, votante1, votante2]) {
    const voto = await apiJson(base, `${url}/votos`, { method: "POST", token: utilizador.token });
    assert.equal(voto.body.voted, true);
  }

  const muda = await apiJson(base, url, {
    method: "PATCH",
    token: gestor.token,
    body: { estado: "EM_ANALISE" },
  });
  assert.equal(muda.status, 200);

  for (const utilizador of [autor, votante1, votante2]) {
    const proprias = await notificacoesDoPedido(base, utilizador.token, id, "ALTERACAO_ESTADO");
    assert.equal(proprias.length, 1, "cada destinatário devia receber exatamente uma notificação");
    assert.equal(proprias[0].idUtilizador, utilizador.id);
    assert.ok(proprias[0].mensagem.includes("EM_ANALISE"));
  }
  assert.equal(
    (await notificacoesDoPedido(base, gestor.token, id, "ALTERACAO_ESTADO")).length,
    0,
    "o gestor não devia receber notificação",
  );

  // Editar sem mudar de estado não notifica ninguém.
  const semMudanca = await apiJson(base, url, {
    method: "PATCH",
    token: gestor.token,
    body: { tags: ["relatorios", "pdf"] },
  });
  assert.equal(semMudanca.status, 200);
  assert.equal(
    (await notificacoesDoPedido(base, autor.token, id, "ALTERACAO_ESTADO")).length,
    1,
    "editar sem mudar de estado não devia gerar notificações",
  );

  // Uma segunda mudança de estado gera uma notificação nova por destinatário.
  const segunda = await apiJson(base, url, {
    method: "PATCH",
    token: gestor.token,
    body: { estado: "APROVADO" },
  });
  assert.equal(segunda.status, 200);
  for (const utilizador of [autor, votante1, votante2]) {
    const proprias = await notificacoesDoPedido(base, utilizador.token, id, "ALTERACAO_ESTADO");
    assert.equal(
      contarDe(proprias, utilizador.id),
      2,
      "cada destinatário devia ter uma notificação por mudança de estado",
    );
  }
});

test("US03 #4 — novo comentário gera notificação para o autor do pedido", async (t) => {
  const { base } = await startApp(t);
  const autor = await createUser(base, "P04");
  const comentador = await createUser(base, "P04");
  const pedido = await createPedido(base, autor.token);
  const id = pedido.idPedido;
  const url = `${PEDIDOS}/${id}/comentarios`;

  const res = await apiJson(base, url, {
    method: "POST",
    token: comentador.token,
    body: { conteudo: "Concordo, também preciso disto." },
  });
  assert.equal(res.status, 201);

  let notificacoes = await notificacoesDoPedido(base, autor.token, id, "NOVO_COMENTARIO");
  assert.equal(notificacoes.length, 1);
  assert.equal(notificacoes[0].idUtilizador, autor.id);

  // O autor a comentar o próprio pedido não se notifica a si próprio.
  const proprio = await apiJson(base, url, {
    method: "POST",
    token: autor.token,
    body: { conteudo: "Acrescento mais contexto." },
  });
  assert.equal(proprio.status, 201);
  notificacoes = await notificacoesDoPedido(base, autor.token, id, "NOVO_COMENTARIO");
  assert.equal(notificacoes.length, 1, "comentar o próprio pedido não devia gerar notificação");
});

test("US03 #5 (segurança) — notificações só são lidas, alteradas e eliminadas pelo próprio destinatário", async (t) => {
  const { base } = await startApp(t);
  const autor = await createUser(base, "P04");
  const outro = await createUser(base, "P04");
  const gestor = await createUser(base, "P01");
  const pedido = await createPedido(base, autor.token);

  await apiJson(base, `${PEDIDOS}/${pedido.idPedido}`, {
    method: "PATCH",
    token: gestor.token,
    body: { estado: "EM_ANALISE" },
  });

  const autorList = await apiJson(base, "/api/v1/notifications", { token: autor.token });
  assert.equal(autorList.status, 200);
  assert.equal(autorList.body.length, 1);
  const notifId = autorList.body[0].idNotificacao;

  // Outro utilizador não vê, não altera e não elimina notificações alheias.
  const outroList = await apiJson(base, "/api/v1/notifications", { token: outro.token });
  assert.equal(outroList.status, 200);
  assert.equal(outroList.body.length, 0);

  const outroPatch = await apiJson(base, `/api/v1/notifications/${notifId}`, {
    method: "PATCH",
    token: outro.token,
    body: { lida: true },
  });
  assert.equal(outroPatch.status, 403);

  const outroDelete = await apiJson(base, `/api/v1/notifications/${notifId}`, {
    method: "DELETE",
    token: outro.token,
  });
  assert.equal(outroDelete.status, 403);

  // O próprio destinatário pode marcar como lida e eliminar.
  const ownPatch = await apiJson(base, `/api/v1/notifications/${notifId}`, {
    method: "PATCH",
    token: autor.token,
    body: { lida: true },
  });
  assert.equal(ownPatch.status, 200);
  assert.equal(ownPatch.body.lida, true);

  const ownDelete = await apiJson(base, `/api/v1/notifications/${notifId}`, {
    method: "DELETE",
    token: autor.token,
  });
  assert.equal(ownDelete.status, 204);
});
