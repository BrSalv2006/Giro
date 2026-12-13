// US04 / RF04 — Priorização assistida por IA (persona P01, cenário C01).
// Critérios: CA4.1, CA4.2, CA4.3, RNF-SEG-05.
import { test, onTestFinished } from "vitest";
import assert from "node:assert/strict";
import { startApp, apiJson, createUser, createPedido, listAll } from "./helpers.js";

const PEDIDOS = "/api/v1/pedidos";
const LOGS = "/api/v1/analytics"; // no backend, /analytics lista os Log (só P01, P02, P03 e P05)
const GEMINI_HOST = "https://generativelanguage.googleapis.com";

// Dados pessoais que nunca podem sair do backend nem aparecer na resposta.
const PII = {
  email: "joao.silva@exemplo.pt",
  telefone: "+351 912 345 678",
  nif: "123456789",
  handle: "@joaosilva",
};

const pedidoComPII = {
  titulo: "Notificar clientes por email",
  descricao: `Enviar aviso para ${PII.email}, ligar para ${PII.telefone}, NIF ${PII.nif} e seguir ${PII.handle} no Twitter.`,
  categoria: "MELHORIA",
};

const sugerir = (base, token, idPedido) =>
  apiJson(base, `${PEDIDOS}/${idPedido}/ia-priorizacao`, { method: "POST", token });

const buscarPedido = async (base, token, id) =>
  (await listAll(base, PEDIDOS, token)).find((p) => p.idPedido === id);

function assertSugestao(corpo, idPedido) {
  assert.equal(corpo.idPedido, idPedido);
  assert.equal(corpo.advisoryOnly, true, "a sugestão da IA é só consultiva");
  assert.ok(
    Number.isInteger(corpo.impactoSugerido) &&
      corpo.impactoSugerido >= 1 &&
      corpo.impactoSugerido <= 10,
    `impactoSugerido inválido: ${corpo.impactoSugerido}`,
  );
  assert.ok(
    Number.isInteger(corpo.esforcoSugerido) && corpo.esforcoSugerido >= 1,
    `esforcoSugerido inválido: ${corpo.esforcoSugerido}`,
  );
  assert.equal(typeof corpo.scorePrioridade, "number");
  assert.ok(typeof corpo.justificacao === "string" && corpo.justificacao.length > 0);
}

/**
 * Simula o Gemini só para os pedidos ao Gemini; os restantes fetch (os do teste para o servidor local) passam
 * normalmente. Define uma chave falsa e repõe tudo no fim do teste.
 * Usa `gemini.responder(fn)` para escolher o que o Gemini "responde" (ou lança) em cada cenário.
 */
function simularGemini(_t) {
  const fetchOriginal = globalThis.fetch;
  const chamadas = [];
  let responder = () => {
    throw new Error("Gemini simulado sem resposta configurada");
  };

  process.env.GEMINI_API_KEY = "chave-de-teste";
  globalThis.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : (input.url ?? String(input));
    if (!url.startsWith(GEMINI_HOST)) return fetchOriginal(input, init);
    chamadas.push({ url, body: String(init?.body ?? "") });
    return responder();
  };
  onTestFinished(() => {
    globalThis.fetch = fetchOriginal;
    delete process.env.GEMINI_API_KEY;
  });

  return {
    chamadas,
    responder: (fn) => {
      responder = fn;
    },
  };
}

const respostaGemini = (texto) =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: texto }] } }] }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });

test("US04 #1 — /ia-priorizacao remove PII (e-mail, telefone, NIF, @handle) e devolve impacto e esforço consultivos", async (t) => {
  const { base } = await startApp(t);
  const cliente = await createUser(base, "P04");
  const gestor = await createUser(base, "P01");
  const pedido = await createPedido(base, cliente.token, pedidoComPII);

  const res = await sugerir(base, gestor.token, pedido.idPedido);
  assert.equal(res.status, 200);
  assertSugestao(res.body, pedido.idPedido);

  const resposta = JSON.stringify(res.body);
  for (const [tipo, valor] of Object.entries(PII)) {
    assert.ok(!resposta.includes(valor), `${tipo} (${valor}) não devia aparecer na resposta`);
  }
  assert.ok(
    res.body.sanitizedText.includes("Notificar clientes por email"),
    "o texto legítimo devia ser mantido",
  );
});

test("US04 #2 (reformulado) — a edição manual de impacto e esforço sobrepõe-se à IA, que nunca altera o pedido", async (t) => {
  const { base } = await startApp(t);
  const cliente = await createUser(base, "P04");
  const gestor = await createUser(base, "P01");
  const pedido = await createPedido(base, cliente.token);
  const id = pedido.idPedido;
  const url = `${PEDIDOS}/${id}`;

  // A IA sugere, mas não grava nada no pedido.
  const sugestao = await sugerir(base, gestor.token, id);
  assert.equal(sugestao.status, 200);
  let atual = await buscarPedido(base, gestor.token, id);
  assert.ok(atual.impactoNegocio == null, "a sugestão da IA não devia preencher impactoNegocio");
  assert.ok(atual.esforcoEstimado == null, "a sugestão da IA não devia preencher esforcoEstimado");
  assert.equal(atual.estado, "SUBMETIDO");

  // O gestor decide valores diferentes dos sugeridos.
  const impactoManual = sugestao.body.impactoSugerido === 10 ? 1 : 10;
  const esforcoManual = sugestao.body.esforcoSugerido === 13 ? 1 : 13;
  const edicao = await apiJson(base, url, {
    method: "PATCH",
    token: gestor.token,
    body: { impactoNegocio: impactoManual, esforcoEstimado: esforcoManual },
  });
  assert.equal(edicao.status, 200);
  atual = await buscarPedido(base, gestor.token, id);
  assert.equal(atual.impactoNegocio, impactoManual);
  assert.equal(atual.esforcoEstimado, esforcoManual);

  // Pedir nova sugestão não repõe os valores da IA.
  const outraSugestao = await sugerir(base, gestor.token, id);
  assert.equal(outraSugestao.status, 200);
  atual = await buscarPedido(base, gestor.token, id);
  assert.equal(atual.impactoNegocio, impactoManual, "a IA não pode sobrepor-se ao valor manual");
  assert.equal(atual.esforcoEstimado, esforcoManual, "a IA não pode sobrepor-se ao valor manual");

  // Só quem faz triagem decide: o autor (P04) não pode alterar as estimativas.
  const doAutor = await apiJson(base, url, {
    method: "PATCH",
    token: cliente.token,
    body: { impactoNegocio: 1 },
  });
  assert.equal(doAutor.status, 403);
  atual = await buscarPedido(base, gestor.token, id);
  assert.equal(atual.impactoNegocio, impactoManual);
});

test("US04 #3 — sem API do Gemini ou com falhas, a IA cai no fallback não bloqueante e a triagem manual continua", async (t) => {
  const { base } = await startApp(t);
  const cliente = await createUser(base, "P04");
  const gestor = await createUser(base, "P01");
  const pedido = await createPedido(base, cliente.token, pedidoComPII);
  const id = pedido.idPedido;

  // Cenário A: sem chave configurada (o helpers.js garante que não há GEMINI_API_KEY).
  const semChave = await sugerir(base, gestor.token, id);
  assert.equal(semChave.status, 200);
  assertSugestao(semChave.body, id);
  assert.equal(semChave.body.available, false, "sem chave, a IA devia estar indisponível");
  assert.equal(semChave.body.fallback, true);

  // A triagem manual continua possível.
  const manual = await apiJson(base, `${PEDIDOS}/${id}`, {
    method: "PATCH",
    token: gestor.token,
    body: { impactoNegocio: 7, esforcoEstimado: 5 },
  });
  assert.equal(manual.status, 200);

  // Cenário B: chave configurada, mas o Gemini falha de várias maneiras.
  const gemini = simularGemini(t);
  const falhas = {
    "erro de rede": () => {
      throw new TypeError("fetch failed");
    },
    "HTTP 500": () => new Response("erro interno", { status: 500 }),
    "resposta que não é JSON": () => respostaGemini("isto não é JSON"),
    "resposta sem candidatos": () =>
      new Response(JSON.stringify({ candidates: [] }), { status: 200 }),
  };
  for (const [nome, simular] of Object.entries(falhas)) {
    gemini.responder(simular);
    const res = await sugerir(base, gestor.token, id);
    assert.equal(res.status, 200, `${nome}: a falha da IA não pode bloquear o pedido`);
    assertSugestao(res.body, id);
    assert.equal(res.body.fallback, true, `${nome}: devia usar o fallback`);
  }
  assert.equal(
    gemini.chamadas.length,
    Object.keys(falhas).length,
    "o Gemini devia ter sido tentado em cada cenário",
  );

  // Cenário C: Gemini a funcionar. Usa a resposta da IA e nunca recebe dados pessoais.
  gemini.responder(() =>
    respostaGemini(
      JSON.stringify({
        scorePrioridade: 7.5,
        esforcoSugerido: 5,
        impactoSugerido: 8,
        justificacao: "Impacto elevado.",
      }),
    ),
  );
  const ok = await sugerir(base, gestor.token, id);
  assert.equal(ok.status, 200);
  assertSugestao(ok.body, id);
  assert.equal(ok.body.fallback, false);
  assert.equal(ok.body.available, true);
  assert.equal(ok.body.impactoSugerido, 8);
  assert.equal(ok.body.esforcoSugerido, 5);

  const enviado = gemini.chamadas.at(-1).body;
  assert.ok(
    enviado.includes("Notificar clientes por email"),
    "o texto legítimo devia ser enviado ao Gemini",
  );
  for (const [tipo, valor] of Object.entries(PII)) {
    assert.ok(!enviado.includes(valor), `${tipo} (${valor}) não pode ser enviado ao Gemini`);
  }
});

test("US04 #4 — só P01, P02 e P05 pedem sugestões; P03 e P04 recebem 403 e sem token 401", async (t) => {
  const { base } = await startApp(t);
  const cliente = await createUser(base, "P04");
  const dev = await createUser(base, "P03");
  const p01 = await createUser(base, "P01");
  const p02 = await createUser(base, "P02");
  const admin = await createUser(base, "P05");
  const pedido = await createPedido(base, cliente.token);
  const id = pedido.idPedido;
  const consultasIA = async () =>
    (await listAll(base, LOGS, admin.token)).filter((l) => l.acao === "CONSULTA_IA_PRIORIZACAO");

  const semToken = await sugerir(base, undefined, id);
  assert.equal(semToken.status, 401);

  for (const utilizador of [cliente, dev]) {
    const res = await sugerir(base, utilizador.token, id);
    assert.equal(res.status, 403, `${utilizador.papel} não devia ter acesso à priorização por IA`);
  }
  assert.equal(
    (await consultasIA()).length,
    0,
    "pedidos bloqueados não podem gerar Log de consulta",
  );

  for (const utilizador of [p01, p02, admin]) {
    const res = await sugerir(base, utilizador.token, id);
    assert.equal(res.status, 200, `${utilizador.papel} devia ter acesso à priorização por IA`);
  }
  const logs = await consultasIA();
  assert.deepEqual(
    logs.map((l) => l.idUtilizador).sort(),
    [p01.id, p02.id, admin.id].sort(),
    "cada consulta permitida devia ficar registada com o utilizador certo",
  );
});
