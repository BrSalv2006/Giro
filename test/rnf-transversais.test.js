// Requisitos não funcionais transversais: autenticação por JWT. Critérios: RNF-SEG-01, RNF-DIS-01.
import { test } from "vitest";
import assert from "node:assert/strict";
import { startApp, apiJson, createUser, signTestToken } from "./helpers.js";

const PEDIDOS = "/api/v1/pedidos";
const USERS = "/api/v1/users";

const agora = () => Math.floor(Date.now() / 1000);
const base64url = (objeto) => Buffer.from(JSON.stringify(objeto)).toString("base64url");

/** Assina um token com o segredo de teste, no formato que o backend espera. */
const assinar = (utilizador, extra = {}, segredo) =>
  signTestToken(
    { sub: utilizador.id, papel: utilizador.papel, email: utilizador.email, ...extra },
    segredo,
  );

test("RNF-SEG-01 #2 — token expirado é rejeitado com 401 em qualquer rota protegida", async (t) => {
  const { base } = await startApp(t);
  const cliente = await createUser(base, "P04");
  const admin = await createUser(base, "P05");

  // Controlo: um token válido (ainda a 1 hora do fim) funciona.
  const valido = assinar(cliente, { iat: agora(), exp: agora() + 3600 });
  assert.equal((await apiJson(base, PEDIDOS, { token: valido })).status, 200);

  // Expirado há 10 segundos.
  const expirado = assinar(cliente, { iat: agora() - 3700, exp: agora() - 10 });
  const resposta = await apiJson(base, PEDIDOS, { token: expirado });
  assert.equal(resposta.status, 401);
  assert.equal(typeof resposta.body.error, "string");

  // Em escrita também (e a autenticação falha antes de qualquer validação do corpo).
  const escrita = await apiJson(base, PEDIDOS, {
    method: "POST",
    token: expirado,
    body: {
      titulo: "Pedido com token expirado",
      descricao: "Não devia ser criado.",
      categoria: "MELHORIA",
    },
  });
  assert.equal(escrita.status, 401);

  // Um administrador com token expirado recebe 401 (não autenticado) e não 403 (sem permissão).
  const adminExpirado = assinar(admin, { iat: agora() - 3700, exp: agora() - 10 });
  assert.equal((await apiJson(base, USERS, { token: adminExpirado })).status, 401);
  assert.equal(
    (await apiJson(base, USERS, { token: assinar(admin, { iat: agora(), exp: agora() + 3600 }) }))
      .status,
    200,
  );

  // O pedido rejeitado não pode ter gravado nada.
  const pedidos = await apiJson(base, PEDIDOS, { token: valido });
  assert.deepEqual(pedidos.body, []);
});

test("RNF-SEG-01 #2 (extra) — tokens forjados, adulterados ou mal formados são rejeitados com 401", async (t) => {
  const { base } = await startApp(t);
  const cliente = await createUser(base, "P04");
  const validadePadrao = { iat: agora(), exp: agora() + 3600 };

  // Assinado com outro segredo.
  const outroSegredo = assinar(
    cliente,
    validadePadrao,
    "um-segredo-completamente-diferente-32-chars",
  );
  assert.equal(
    (await apiJson(base, PEDIDOS, { token: outroSegredo })).status,
    401,
    "segredo errado",
  );

  // Adulterado: o cliente tenta subir-se a P05 alterando o payload sem voltar a assinar.
  const [cabecalho, payload, assinatura] = cliente.token.split(".");
  const adulterado = JSON.parse(Buffer.from(payload, "base64url").toString());
  adulterado.papel = "P05";
  const tokenAdulterado = [cabecalho, base64url(adulterado), assinatura].join(".");
  assert.equal(
    (await apiJson(base, USERS, { token: tokenAdulterado })).status,
    401,
    "payload adulterado",
  );
  assert.equal(
    (await apiJson(base, USERS, { token: cliente.token })).status,
    403,
    "o P04 verdadeiro continua sem acesso",
  );

  // Sem assinatura (alg "none").
  const semAssinatura = `${base64url({ alg: "none", typ: "JWT" })}.${base64url({ sub: cliente.id, papel: "P05", ...validadePadrao })}.`;
  assert.equal(
    (await apiJson(base, USERS, { token: semAssinatura })).status,
    401,
    "token sem assinatura",
  );

  // Lixo e valores vazios.
  for (const lixo of ["abc", "a.b.c", "Bearer", ""]) {
    const res = await apiJson(base, PEDIDOS, { token: lixo || undefined });
    assert.equal(res.status, 401, `token "${lixo}" devia ser rejeitado`);
  }
});
