// US01 / RF01 — Submissão de pedidos de funcionalidade (persona P04, cenário C04). Critérios: CA1.1, CA1.2.
import { test } from "vitest";
import assert from "node:assert/strict";
import { startApp, apiJson, createUser, listAll } from "./helpers.js";

const PEDIDOS = "/api/v1/pedidos";

const pedidoValido = {
  titulo: "Exportar relatório em PDF",
  descricao: "Como cliente quero exportar o relatório mensal para PDF.",
  categoria: "MELHORIA",
  tags: ["relatorios", "exportacao"],
};

test("US01 #1 — submissão válida cria pedido SUBMETIDO e aparece no catálogo", async (t) => {
  const { base } = await startApp(t);
  const cliente = await createUser(base, "P04");

  const res = await apiJson(base, PEDIDOS, {
    method: "POST",
    token: cliente.token,
    body: pedidoValido,
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.estado, "SUBMETIDO");
  assert.equal(res.body.idAutor, cliente.id);
  assert.equal(res.body.titulo, pedidoValido.titulo);
  assert.equal(res.body.descricao, pedidoValido.descricao);
  assert.equal(res.body.categoria, pedidoValido.categoria);
  assert.deepEqual(res.body.tags, pedidoValido.tags);

  const catalogo = await listAll(base, PEDIDOS, cliente.token);
  assert.equal(catalogo.length, 1);
  const guardado = catalogo.find((p) => p.idPedido === res.body.idPedido);
  assert.ok(guardado, "o pedido criado deve aparecer na listagem");
  assert.equal(guardado.titulo, pedidoValido.titulo);
  assert.equal(guardado.estado, "SUBMETIDO");
  assert.deepEqual(guardado.tags, pedidoValido.tags);
});

test("US01 #2 — submissão sem campo obrigatório devolve 400 e não grava", async (t) => {
  const { base } = await startApp(t);
  const cliente = await createUser(base, "P04");

  for (const campo of ["titulo", "descricao", "categoria"]) {
    const body = { ...pedidoValido };
    delete body[campo];
    const res = await apiJson(base, PEDIDOS, { method: "POST", token: cliente.token, body });
    assert.equal(res.status, 400, `sem "${campo}" devia devolver 400`);
  }

  // Um campo obrigatório só com espaços também conta como em falta.
  const soEspacos = await apiJson(base, PEDIDOS, {
    method: "POST",
    token: cliente.token,
    body: { ...pedidoValido, titulo: "   " },
  });
  assert.equal(soEspacos.status, 400, "título só com espaços devia devolver 400");

  assert.deepEqual(
    await listAll(base, PEDIDOS, cliente.token),
    [],
    "nenhum pedido inválido pode ficar gravado",
  );
});

test("US01 #3 — submissão sem token devolve 401 e não grava", async (t) => {
  const { base } = await startApp(t);
  const cliente = await createUser(base, "P04");

  const semToken = await apiJson(base, PEDIDOS, { method: "POST", body: pedidoValido });
  assert.equal(semToken.status, 401);

  const tokenInvalido = await apiJson(base, PEDIDOS, {
    method: "POST",
    token: "token-invalido",
    body: pedidoValido,
  });
  assert.equal(tokenInvalido.status, 401);

  assert.deepEqual(
    await listAll(base, PEDIDOS, cliente.token),
    [],
    "nenhum pedido pode ficar gravado sem autenticação",
  );
});
