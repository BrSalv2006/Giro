// US09 / RF09 — Administração de contas, RBAC e auditoria (persona P05, cenário C05).
// Critérios: CA9.1, CA9.2, CA9.3, CA9.4, RNF-SEG-02.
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

const AUTH = "/api/v1/auth";
const USERS = "/api/v1/users";
const ANALYTICS = "/api/v1/analytics"; // no backend, /analytics lista os Log
const PEDIDOS = "/api/v1/pedidos";
const UUID_INEXISTENTE = "00000000-0000-4000-8000-000000000000";

const TODOS = ["P01", "P02", "P03", "P04", "P05"];
const GESTAO = ["P01", "P02", "P03", "P05"];
const TRIAGEM = ["P01", "P02", "P05"];

const registar = (base, body) => apiJson(base, `${AUTH}/register`, { method: "POST", body });
const entrar = (base, email, password) =>
  apiJson(base, `${AUTH}/login`, { method: "POST", body: { email, password } });
const patchUser = (base, token, id, body) =>
  apiJson(base, `${USERS}/${id}`, { method: "PATCH", token, body });
const carimbo = (registo) => registo.dataHora ?? registo.dataCriacao ?? registo.dataAlteracao;

test("US09 #1 — contas: e-mail único (409), validações, sem passwordHash exposto e conta desativada bloqueada (403)", async (t) => {
  const { base } = await startApp(t);
  const admin = await createUser(base, "P05");
  const dados = {
    firstName: "Ana",
    lastName: "Silva",
    email: "ana@giro.test",
    password: "Password123!",
  };

  const registo = await registar(base, dados);
  assert.equal(registo.status, 201);
  assert.equal(registo.body.user.nome, "Ana Silva");
  assert.equal(registo.body.user.papel, "P04", "o papel por omissão é P04");
  assert.equal(registo.body.token, undefined);
  assert.ok(
    registo.cookies.some((c) => c.startsWith("giro_access_token=")),
    "o registo deve definir o cookie httpOnly",
  );
  assert.ok(
    !JSON.stringify(registo.body).includes("passwordHash"),
    "o registo não pode expor passwordHash",
  );

  assert.equal((await registar(base, dados)).status, 409, "e-mail repetido");
  assert.equal(
    (await registar(base, { ...dados, email: "outra@giro.test", password: "curta" })).status,
    400,
    "palavra-passe curta",
  );
  assert.equal(
    (await registar(base, { ...dados, email: "so-nums@giro.test", password: "12345678" })).status,
    400,
    "palavra-passe só com números",
  );
  assert.equal(
    (await registar(base, { ...dados, email: "sem-simb@giro.test", password: "Password1" })).status,
    400,
    "palavra-passe sem símbolo",
  );
  assert.equal(
    (await registar(base, { ...dados, email: "sem-maiusc@giro.test", password: "password1!" }))
      .status,
    400,
    "palavra-passe sem maiúscula",
  );
  assert.equal(
    (await registar(base, { ...dados, email: "sem-minusc@giro.test", password: "PASSWORD1!" }))
      .status,
    400,
    "palavra-passe sem minúscula",
  );
  assert.equal(
    (await registar(base, { ...dados, email: "nao-e-um-email" })).status,
    400,
    "e-mail inválido",
  );
  assert.equal(
    (await registar(base, { email: "sem-nome@giro.test", password: "Password123!" })).status,
    400,
    "sem nome",
  );
  assert.equal(
    (await registar(base, { ...dados, email: "papel@giro.test", papel: "P09" })).status,
    400,
    "papel inexistente",
  );

  // Issue #6: bloqueia caracteres especiais / SQLi / dígitos no nome e aceita nomes internacionais
  for (const badName of [
    "Ana'; DROP TABLE Utilizador;--",
    "Ana <script>",
    "Ana=1",
    "Ana123",
    "Ana$Silva",
    "Ana--Silva",
  ]) {
    assert.equal(
      (
        await registar(base, {
          ...dados,
          firstName: badName,
          email: `bad-${Math.random()}@giro.test`,
        })
      ).status,
      400,
      `nome inválido "${badName}" deve dar 400`,
    );
    assert.equal(
      (
        await registar(base, {
          ...dados,
          lastName: badName,
          email: `badl-${Math.random()}@giro.test`,
        })
      ).status,
      400,
      `apelido inválido "${badName}" deve dar 400`,
    );
  }
  for (const [fn, ln, em] of [
    ["João-Pedro", "Conceição", "joao@giro.test"],
    ["José María", "García-López", "jose@giro.test"],
    ["Łukasz", "Żółć", "lukasz@giro.test"],
    ["Михаил", "Иванов", "mikhail@giro.test"],
  ]) {
    const okRes = await registar(base, {
      firstName: fn,
      lastName: ln,
      email: em,
      password: "Password123!",
    });
    assert.equal(okRes.status, 201, `nome internacional "${fn} ${ln}" devia ser aceite`);
  }
  const weakReset = await apiJson(base, `${AUTH}/reset-password`, {
    method: "POST",
    body: { accessToken: "tok", refreshToken: "ref", password: "Password1" },
  });
  assert.equal(weakReset.status, 400, "reset-password deve rejeitar palavra-passe sem símbolo");

  // PATCH /auth/profile atualiza firstName/lastName e display_name
  const anaCookie = registo.cookies
    .find((c) => c.startsWith("giro_access_token="))
    ?.split(";")[0]
    .slice("giro_access_token=".length);
  assert.equal(
    (
      await apiJson(base, `${AUTH}/profile`, {
        method: "PATCH",
        body: { firstName: "A", lastName: "B" },
      })
    ).status,
    401,
  );
  assert.equal(
    (
      await apiJson(base, `${AUTH}/profile`, {
        method: "PATCH",
        token: anaCookie,
        body: { firstName: "Ana123", lastName: "Silva" },
      })
    ).status,
    400,
  );
  const profileRes = await apiJson(base, `${AUTH}/profile`, {
    method: "PATCH",
    token: anaCookie,
    body: { firstName: "Ana-Maria", lastName: "Conceição" },
  });
  assert.equal(profileRes.status, 200);
  assert.equal(profileRes.body.user.nome, "Ana-Maria Conceição");

  const login = await entrar(base, dados.email, dados.password);
  assert.equal(login.status, 200);
  assert.equal(login.body.user.email, dados.email);
  assert.ok(!JSON.stringify(login.body).includes("passwordHash"));
  assert.equal(
    (await entrar(base, dados.email, "PasswordErrada1")).status,
    401,
    "palavra-passe errada",
  );
  assert.equal(
    (await entrar(base, "ninguem@giro.test", dados.password)).status,
    401,
    "e-mail desconhecido",
  );
  assert.equal(
    (await entrar(base, "nao-e-um-email", dados.password)).status,
    400,
    "e-mail inválido no login",
  );

  // A listagem de utilizadores nunca traz passwordHash.
  const utilizadores = await listAll(base, USERS, admin.token);
  assert.ok(utilizadores.length >= 2);
  for (const u of utilizadores)
    assert.ok(!("passwordHash" in u), `o utilizador ${u.email} não pode expor passwordHash`);

  // Desativar a conta: o login passa a ser 403 e a resposta não traz passwordHash.
  const idAna = registo.body.user.id;
  const desativar = await patchUser(base, admin.token, idAna, { ativo: false });
  assert.equal(desativar.status, 200);
  assert.equal(desativar.body.ativo, false);
  assert.ok(!("passwordHash" in desativar.body));
  assert.equal(
    (await entrar(base, dados.email, dados.password)).status,
    403,
    "conta desativada não pode entrar",
  );

  // Reativar devolve o acesso.
  assert.equal((await patchUser(base, admin.token, idAna, { ativo: true })).status, 200);
  assert.equal(
    (await entrar(base, dados.email, dados.password)).status,
    200,
    "conta reativada volta a entrar",
  );
});

test("US09 #2 — admin altera o papel (P01–P05), fica no Log e vale no login seguinte (o efeito imediato fica pendente)", async (t) => {
  const { base } = await startApp(t);
  const admin = await createUser(base, "P05");
  const gestor = await createUser(base, "P01");
  const alvo = await createUser(base, "P04");

  for (const papel of ["P01", "P02", "P03", "P05", "P04"]) {
    const alteracao = await patchUser(base, admin.token, alvo.id, { papel });
    assert.equal(alteracao.status, 200, `devia conseguir passar a ${papel}`);
    assert.equal(alteracao.body.papel, papel);
    assert.ok(!("passwordHash" in alteracao.body));

    // No login seguinte, o novo papel está em vigor.
    const login = await entrar(base, alvo.email, alvo.password);
    assert.equal(login.status, 200);
    assert.equal(login.body.user.papel, papel);
    const loginToken = login.cookies
      .find((c) => c.startsWith("giro_access_token="))
      ?.split(";")[0]
      .slice("giro_access_token=".length);
    const analytics = await apiJson(base, ANALYTICS, { token: loginToken });
    assert.equal(
      analytics.status,
      papel === "P04" ? 403 : 200,
      `com o papel ${papel}, /analytics devia dar ${papel === "P04" ? 403 : 200}`,
    );
  }

  const logs = (await listAll(base, ANALYTICS, admin.token)).filter(
    (l) => l.acao === "ALTERACAO_PERFIL" && l.detalhes?.targetId === alvo.id,
  );
  assert.deepEqual(logs.map((l) => l.detalhes.papel).sort(), ["P01", "P02", "P03", "P04", "P05"]);
  assert.ok(
    logs.every((l) => l.recurso === "Utilizador" && l.idUtilizador === admin.id),
    "cada alteração devia ficar associada ao admin",
  );

  // Pedidos inválidos ou sem permissão não alteram nada nem geram Log.
  assert.equal(
    (await patchUser(base, admin.token, alvo.id, { papel: "P09" })).status,
    400,
    "papel inexistente",
  );
  assert.equal(
    (await patchUser(base, admin.token, alvo.id, {})).status,
    400,
    "sem papel nem ativo",
  );
  assert.equal(
    (await patchUser(base, admin.token, UUID_INEXISTENTE, { papel: "P03" })).status,
    404,
    "utilizador inexistente",
  );
  assert.equal(
    (await patchUser(base, gestor.token, alvo.id, { papel: "P03" })).status,
    403,
    "só o P05 altera papéis",
  );
  const depois = (await listAll(base, ANALYTICS, admin.token)).filter(
    (l) => l.acao === "ALTERACAO_PERFIL" && l.detalhes?.targetId === alvo.id,
  );
  assert.equal(depois.length, 5, "as tentativas inválidas não podem gerar Log");
  const atuais = await listAll(base, USERS, admin.token);
  assert.equal(atuais.find((u) => u.idUtilizador === alvo.id || u.id === alvo.id).papel, "P04");
});

test("US09 #2 (extra) — a alteração de papel tem efeito imediato, mesmo com o token antigo", async (t) => {
  const { base } = await startApp(t);
  const admin = await createUser(base, "P05");
  const alvo = await createUser(base, "P04");
  assert.equal((await apiJson(base, ANALYTICS, { token: alvo.token })).status, 403);

  assert.equal((await patchUser(base, admin.token, alvo.id, { papel: "P01" })).status, 200);
  const comTokenAntigo = await apiJson(base, ANALYTICS, { token: alvo.token });
  assert.equal(
    comTokenAntigo.status,
    200,
    "com o novo papel (P01), o token antigo devia já dar acesso",
  );
});

test("US09 #2 (extra) — desativar uma conta bloqueia também os tokens já emitidos", async (t) => {
  const { base } = await startApp(t);
  const admin = await createUser(base, "P05");
  const alvo = await createUser(base, "P04");
  assert.equal((await apiJson(base, PEDIDOS, { token: alvo.token })).status, 200);

  assert.equal((await patchUser(base, admin.token, alvo.id, { ativo: false })).status, 200);
  const comTokenAntigo = await apiJson(base, PEDIDOS, { token: alvo.token });
  assert.ok(
    [401, 403].includes(comTokenAntigo.status),
    `a conta desativada devia ser bloqueada, mas devolveu ${comTokenAntigo.status}`,
  );
});

test("US09 #3 — matriz de leitura por papel: o que cada papel pode listar", async (t) => {
  const { base } = await startApp(t);
  const utilizadores = await createRoleUsers(base);

  const leitura = {
    "/api/v1/pedidos": TODOS,
    "/api/v1/notifications": TODOS,
    "/api/v1/user-stories": GESTAO,
    "/api/v1/sprints": GESTAO,
    "/api/v1/roadmap": GESTAO,
    "/api/v1/analytics": GESTAO,
    "/api/v1/users": TRIAGEM,
  };
  for (const [rota, permitidos] of Object.entries(leitura)) {
    assert.equal((await apiJson(base, rota)).status, 401, `${rota} sem token devia dar 401`);
    for (const papel of TODOS) {
      const res = await apiJson(base, rota, { token: utilizadores[papel].token });
      const esperado = permitidos.includes(papel) ? 200 : 403;
      assert.equal(res.status, esperado, `GET ${rota} com ${papel} devia dar ${esperado}`);
    }
  }
});

test("US09 #3 — matriz de escrita por papel nas rotas de domínio e routers genéricos (quem não tem privilégio recebe 403)", async (t) => {
  const { base } = await startApp(t);
  const utilizadores = await createRoleUsers(base);

  const escrita = [
    { metodo: "POST", caminho: "/api/v1/sprints", permitidos: TRIAGEM },
    { metodo: "PATCH", caminho: `/api/v1/sprints/${UUID_INEXISTENTE}`, permitidos: TRIAGEM },
    { metodo: "DELETE", caminho: `/api/v1/sprints/${UUID_INEXISTENTE}`, permitidos: TRIAGEM },
    { metodo: "POST", caminho: "/api/v1/user-stories", permitidos: GESTAO },
    { metodo: "PATCH", caminho: `/api/v1/user-stories/${UUID_INEXISTENTE}`, permitidos: GESTAO },
    { metodo: "POST", caminho: "/api/v1/roadmap", permitidos: GESTAO },
    { metodo: "POST", caminho: "/api/v1/dependencias", permitidos: GESTAO },
    {
      metodo: "POST",
      caminho: `${PEDIDOS}/${UUID_INEXISTENTE}/ia-priorizacao`,
      permitidos: TRIAGEM,
    },
    { metodo: "POST", caminho: "/api/v1/notifications", permitidos: TODOS },
    { metodo: "POST", caminho: "/api/v1/analytics", permitidos: ["P05"] },
    { metodo: "PATCH", caminho: `/api/v1/analytics/${UUID_INEXISTENTE}`, permitidos: ["P05"] },
    { metodo: "DELETE", caminho: `/api/v1/analytics/${UUID_INEXISTENTE}`, permitidos: ["P05"] },
    { metodo: "POST", caminho: "/api/v1/users", permitidos: ["P05"] },
    { metodo: "PATCH", caminho: `${USERS}/${UUID_INEXISTENTE}`, permitidos: ["P05"] },
    { metodo: "DELETE", caminho: `${USERS}/${UUID_INEXISTENTE}`, permitidos: ["P05"] },
  ];
  for (const { metodo, caminho, permitidos } of escrita) {
    const corpo = metodo === "DELETE" ? undefined : {};
    const semToken = await apiJson(base, caminho, { method: metodo, body: corpo });
    assert.equal(semToken.status, 401, `${metodo} ${caminho} sem token devia dar 401`);
    for (const papel of TODOS) {
      const res = await apiJson(base, caminho, {
        method: metodo,
        token: utilizadores[papel].token,
        body: corpo,
      });
      if (permitidos.includes(papel)) {
        // Passa a autorização; o corpo vazio ou o id inexistente falham depois (400/404), nunca por permissões.
        assert.ok(
          ![401, 403].includes(res.status),
          `${metodo} ${caminho} com ${papel} não devia ser barrado por permissões (deu ${res.status})`,
        );
      } else {
        assert.equal(res.status, 403, `${metodo} ${caminho} com ${papel} devia dar 403`);
      }
    }
  }
});

test("US09 #4 (parcial) — /analytics devolve logs com utilizador, ação, detalhes e carimbo temporal (a ordem cronológica fica pendente)", async (t) => {
  const { base } = await startApp(t);
  const cliente = await createUser(base, "P04");
  const gestor = await createUser(base, "P01");
  const admin = await createUser(base, "P05");

  const apagado = await createPedido(base, cliente.token, { titulo: "Pedido a apagar" });
  assert.equal(
    (
      await apiJson(base, `${PEDIDOS}/${apagado.idPedido}`, {
        method: "DELETE",
        token: cliente.token,
      })
    ).status,
    204,
  );

  const pedido = await createPedido(base, cliente.token, { titulo: "Pedido a analisar" });
  assert.equal(
    (
      await apiJson(base, `${PEDIDOS}/${pedido.idPedido}/ia-priorizacao`, {
        method: "POST",
        token: gestor.token,
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await apiJson(base, `${PEDIDOS}/${pedido.idPedido}`, {
        method: "PATCH",
        token: gestor.token,
        body: { estado: "EM_ANALISE" },
      })
    ).status,
    200,
  );
  assert.equal((await patchUser(base, admin.token, cliente.id, { papel: "P03" })).status, 200);

  const logs = await listAll(base, ANALYTICS, gestor.token);
  assert.ok(logs.length >= 4);
  for (const log of logs) {
    assert.equal(typeof log.acao, "string");
    assert.equal(typeof log.recurso, "string");
    assert.equal(typeof log.idUtilizador, "string", `o log ${log.acao} devia ter o utilizador`);
    assert.ok(
      log.detalhes && typeof log.detalhes === "object",
      `o log ${log.acao} devia ter detalhes`,
    );
    assert.ok(
      !Number.isNaN(Date.parse(carimbo(log))),
      `o log ${log.acao} devia ter data/hora válida`,
    );
  }

  const procurar = (acao) => logs.find((l) => l.acao === acao);
  const eliminacao = procurar("ELIMINACAO_PEDIDO");
  assert.equal(eliminacao.idUtilizador, cliente.id);
  assert.equal(eliminacao.detalhes.idPedido, apagado.idPedido);

  const consulta = procurar("CONSULTA_IA_PRIORIZACAO");
  assert.equal(consulta.idUtilizador, gestor.id);
  assert.equal(consulta.detalhes.idPedido, pedido.idPedido);

  const mudancaEstado = procurar("ALTERACAO_ESTADO_PEDIDO");
  assert.equal(mudancaEstado.idUtilizador, gestor.id);
  assert.equal(mudancaEstado.detalhes.estadoAnterior, "SUBMETIDO");
  assert.equal(mudancaEstado.detalhes.estadoNovo, "EM_ANALISE");

  const perfil = procurar("ALTERACAO_PERFIL");
  assert.equal(perfil.idUtilizador, admin.id);
  assert.equal(perfil.detalhes.targetId, cliente.id);
  assert.equal(perfil.detalhes.papel, "P03");
});

test("US09 #5 (parcial) — HistoricoPedido guarda cada versão anterior com idEditor (o nome do campo da data fica pendente)", async (t) => {
  const { base } = await startApp(t);
  const autor = await createUser(base, "P04");
  const gestor = await createUser(base, "P01");
  const original = await createPedido(base, autor.token);
  const url = `${PEDIDOS}/${original.idPedido}`;
  const titulo2 = "Exportar relatório mensal";
  const titulo3 = "Exportar relatório mensal em PDF";

  assert.equal(
    (await apiJson(base, url, { method: "PATCH", token: autor.token, body: { titulo: titulo2 } }))
      .status,
    200,
  );
  assert.equal(
    (
      await apiJson(base, url, {
        method: "PATCH",
        token: autor.token,
        body: { titulo: titulo3, descricao: "Nova descrição." },
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await apiJson(base, url, {
        method: "PATCH",
        token: gestor.token,
        body: { estado: "EM_ANALISE" },
      })
    ).status,
    200,
  );

  const atual = (await listAll(base, PEDIDOS, autor.token)).find(
    (p) => p.idPedido === original.idPedido,
  );
  assert.equal(atual.titulo, titulo3);
  assert.equal(atual.historico.length, 3, "cada alteração devia gerar uma versão no histórico");

  const versao1 = atual.historico.find((h) => h.tituloAnterior === original.titulo);
  assert.ok(versao1, "a primeira versão (título original) devia estar no histórico");
  assert.equal(versao1.descricaoAnterior, original.descricao);
  assert.equal(versao1.idEditor, autor.id);

  const versao2 = atual.historico.find((h) => h.tituloAnterior === titulo2);
  assert.ok(versao2, "a segunda versão devia estar no histórico");
  assert.equal(
    versao2.descricaoAnterior,
    original.descricao,
    "a descrição só mudou na edição seguinte",
  );
  assert.equal(versao2.idEditor, autor.id);

  const versao3 = atual.historico.find((h) => h.idEditor === gestor.id);
  assert.ok(versao3, "a mudança de estado do gestor também fica no histórico");
  assert.equal(versao3.tituloAnterior, titulo3);
  assert.equal(versao3.descricaoAnterior, "Nova descrição.");
  assert.equal(versao3.estadoAnterior, "SUBMETIDO");

  for (const versao of atual.historico) {
    assert.equal(versao.idPedido, original.idPedido);
    assert.equal(versao.categoriaAnterior, original.categoria);
    assert.ok(!Number.isNaN(Date.parse(carimbo(versao))), "cada versão devia ter data/hora");
  }
});

test("US09 #5 (segurança) — /register devolve 400 com corpo nulo/não-objeto e P04 recebe 403 em /users e /analytics", async (t) => {
  const { base } = await startApp(t);
  const cliente = await createUser(base, "P04");

  for (const rawBody of ["null", "[]"]) {
    const res = await fetch(`${base}${AUTH}/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: rawBody,
    });
    assert.equal(res.status, 400, `/register com ${rawBody} devia devolver 400`);
  }

  for (const path of [USERS, ANALYTICS]) {
    const postRes = await apiJson(base, path, {
      method: "POST",
      token: cliente.token,
      body: { fake: true },
    });
    assert.equal(postRes.status, 403, `POST ${path} por P04 devia dar 403`);
    const delRes = await apiJson(base, `${path}/${cliente.id}`, {
      method: "DELETE",
      token: cliente.token,
    });
    assert.equal(delRes.status, 403, `DELETE ${path}/:id por P04 devia dar 403`);
  }
});
