// US02 / RF02 — Gestão de pedidos: pesquisa de semelhantes, edição com histórico e eliminação
// (persona P04, cenário C04). Critérios: CA2.1, CA2.2, CA2.3, RNF-DES-02.
import { test } from "vitest";
import assert from "node:assert/strict";
import { startApp, apiJson, createUser, createPedido, listAll } from "./helpers.js";

const PEDIDOS = "/api/v1/pedidos";
const LOGS = "/api/v1/analytics"; // no backend, /analytics lista os Log (só P01, P02, P03 e P05)

const buscarPedido = async (base, token, id) =>
  (await listAll(base, PEDIDOS, token)).find((p) => p.idPedido === id);

test("US02 #1 — /pedidos/semelhantes ignora pesquisas com menos de 3 caracteres e responde em menos de 200 ms", async (t) => {
  const { base } = await startApp(t);
  const cliente = await createUser(base, "P04");
  const relatorio = await createPedido(base, cliente.token, {
    titulo: "Exportar relatório em PDF",
    descricao: "Preciso de exportar o relatório mensal.",
  });
  await createPedido(base, cliente.token, {
    titulo: "Modo escuro",
    descricao: "Preciso de um tema escuro para trabalhar de noite.",
  });

  const pesquisar = (q) =>
    apiJson(base, `${PEDIDOS}/semelhantes?q=${encodeURIComponent(q)}`, { token: cliente.token });

  // Menos de 3 caracteres (ou sem q): ignorado, devolve lista vazia.
  for (const curto of ["", "a", "ab", "  ab  "]) {
    const res = await pesquisar(curto);
    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.matches,
      [],
      `"${curto}" tem menos de 3 caracteres e devia ser ignorado`,
    );
  }
  const semQ = await apiJson(base, `${PEDIDOS}/semelhantes`, { token: cliente.token });
  assert.equal(semQ.status, 200);
  assert.deepEqual(semQ.body.matches, []);

  // 3 caracteres ou mais: devolve os semelhantes, o mais parecido primeiro.
  const inicio = performance.now();
  const res = await pesquisar("rel");
  const duracao = performance.now() - inicio;
  assert.equal(res.status, 200);
  assert.ok(res.body.matches.length >= 1, "devia devolver pelo menos um pedido semelhante");
  assert.equal(res.body.matches[0].idPedido, relatorio.idPedido);
  assert.ok(duracao < 200, `devia responder em menos de 200 ms, demorou ${duracao.toFixed(0)} ms`);
});

test("US02 #2 — autor edita pedido SUBMETIDO, a edição persiste e grava HistoricoPedido; após sair de SUBMETIDO fica bloqueado", async (t) => {
  const { base } = await startApp(t);
  const autor = await createUser(base, "P04");
  const outro = await createUser(base, "P04");
  const gestor = await createUser(base, "P01");
  const original = await createPedido(base, autor.token);
  const url = `${PEDIDOS}/${original.idPedido}`;
  const novoTitulo = "Exportar relatório mensal em PDF";

  // O autor edita enquanto está submetido.
  const edicao = await apiJson(base, url, {
    method: "PATCH",
    token: autor.token,
    body: { titulo: novoTitulo },
  });
  assert.equal(edicao.status, 200);
  assert.equal(edicao.body.titulo, novoTitulo);

  let atual = await buscarPedido(base, autor.token, original.idPedido);
  assert.equal(atual.titulo, novoTitulo, "a edição devia ficar gravada");
  assert.equal(atual.historico.length, 1, "a edição devia gerar uma entrada de histórico");
  assert.equal(atual.historico[0].tituloAnterior, original.titulo);
  assert.equal(atual.historico[0].idEditor, autor.id);
  assert.equal(atual.historico[0].estadoAnterior, "SUBMETIDO");

  // Outro cliente não pode editar o pedido de outra pessoa.
  const alheia = await apiJson(base, url, {
    method: "PATCH",
    token: outro.token,
    body: { titulo: "Título de outra pessoa" },
  });
  assert.equal(alheia.status, 403);

  // O gestor tira o pedido de submetido.
  const analise = await apiJson(base, url, {
    method: "PATCH",
    token: gestor.token,
    body: { estado: "EM_ANALISE" },
  });
  assert.equal(analise.status, 200);

  // O autor já não pode editar.
  const bloqueada = await apiJson(base, url, {
    method: "PATCH",
    token: autor.token,
    body: { titulo: "Título depois da análise" },
  });
  assert.equal(bloqueada.status, 403);

  atual = await buscarPedido(base, autor.token, original.idPedido);
  assert.equal(atual.titulo, novoTitulo, "a edição bloqueada não pode alterar o título");
  assert.equal(atual.estado, "EM_ANALISE");
  assert.equal(
    atual.historico.length,
    2,
    "só a edição do autor e a mudança de estado geram histórico",
  );
  const entradaDoGestor = atual.historico.find((h) => h.idEditor === gestor.id);
  assert.ok(entradaDoGestor, "a mudança de estado do gestor devia ficar no histórico");
  assert.equal(entradaDoGestor.estadoAnterior, "SUBMETIDO");
});

test("US02 #3 — eliminar pedido SUBMETIDO devolve 204 e grava Log", async (t) => {
  const { base } = await startApp(t);
  const autor = await createUser(base, "P04");
  const admin = await createUser(base, "P05");
  const pedido = await createPedido(base, autor.token);

  const res = await apiJson(base, `${PEDIDOS}/${pedido.idPedido}`, {
    method: "DELETE",
    token: autor.token,
  });
  assert.equal(res.status, 204);
  assert.equal(
    await buscarPedido(base, autor.token, pedido.idPedido),
    undefined,
    "o pedido devia ter desaparecido",
  );

  const logs = await listAll(base, LOGS, admin.token);
  const log = logs.find(
    (l) => l.acao === "ELIMINACAO_PEDIDO" && l.detalhes?.idPedido === pedido.idPedido,
  );
  assert.ok(log, "a eliminação devia ficar registada no Log");
  assert.equal(log.recurso, "Pedido");
  assert.equal(log.idUtilizador, autor.id);
});

test("US02 #4 — eliminar pedido aprovado ou em execução é bloqueado com 409", async (t) => {
  const { base } = await startApp(t);
  const autor = await createUser(base, "P04");
  const gestor = await createUser(base, "P01");
  const admin = await createUser(base, "P05");
  const pedido = await createPedido(base, autor.token);
  const url = `${PEDIDOS}/${pedido.idPedido}`;

  for (const estado of ["EM_ANALISE", "APROVADO", "EM_DESENVOLVIMENTO"]) {
    const muda = await apiJson(base, url, {
      method: "PATCH",
      token: gestor.token,
      body: { estado },
    });
    assert.equal(muda.status, 200, `o gestor devia conseguir passar o pedido a ${estado}`);

    const doAutor = await apiJson(base, url, { method: "DELETE", token: autor.token });
    assert.equal(doAutor.status, 409, `o autor não pode eliminar um pedido ${estado}`);

    const doAdmin = await apiJson(base, url, { method: "DELETE", token: admin.token });
    assert.equal(doAdmin.status, 409, `nem o administrador pode eliminar um pedido ${estado}`);
  }

  const atual = await buscarPedido(base, autor.token, pedido.idPedido);
  assert.ok(atual, "o pedido devia continuar a existir");
  assert.equal(atual.estado, "EM_DESENVOLVIMENTO");

  const logs = await listAll(base, LOGS, admin.token);
  assert.equal(
    logs.some((l) => l.acao === "ELIMINACAO_PEDIDO" && l.detalhes?.idPedido === pedido.idPedido),
    false,
    "tentativas bloqueadas não podem gerar Log de eliminação",
  );
});
