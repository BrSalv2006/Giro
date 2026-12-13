import { test } from "vitest";
import assert from "node:assert/strict";
import { startApp, apiJson, createUser } from "./helpers.js";

const AUTH = "/api/v1/auth";

test("MFA (TOTP): enroll, verify (aal1 -> aal2 cookie), login mfaRequired e unenroll", async (t) => {
  const { base } = await startApp(t);
  const user = await createUser(base, "P04");

  // Sem token não acede
  assert.equal((await apiJson(base, `${AUTH}/mfa/factors`)).status, 401);

  // Enroll TOTP
  const enroll = await apiJson(base, `${AUTH}/mfa/enroll`, {
    method: "POST",
    token: user.token,
    body: { friendlyName: "Meu Telemóvel" },
  });
  assert.equal(enroll.status, 201);
  assert.ok(enroll.body.factorId);
  assert.ok(enroll.body.qrCode);
  assert.ok(enroll.body.secret);

  // Código inválido falha
  const badVerify = await apiJson(base, `${AUTH}/mfa/verify`, {
    method: "POST",
    token: user.token,
    body: { factorId: enroll.body.factorId, code: "000000" },
  });
  assert.equal(badVerify.status, 400);

  // Código válido devolve cookie aal2
  const verify = await apiJson(base, `${AUTH}/mfa/verify`, {
    method: "POST",
    token: user.token,
    body: { factorId: enroll.body.factorId, code: "123456" },
  });
  assert.equal(verify.status, 200);
  assert.equal(verify.body.aal, "aal2");
  assert.ok(verify.cookies.some((c) => c.startsWith("giro_access_token=")));

  // Login subsequente indica mfaRequired: true
  const loginRes = await apiJson(base, `${AUTH}/login`, {
    method: "POST",
    body: { email: user.email, password: user.password },
  });
  assert.equal(loginRes.status, 200);
  assert.equal(loginRes.body.mfaRequired, true);
  assert.equal(loginRes.body.factors.length, 1);

  // Unenroll remove o fator
  const unenroll = await apiJson(base, `${AUTH}/mfa/factors/${enroll.body.factorId}`, {
    method: "DELETE",
    token: user.token,
  });
  assert.equal(unenroll.status, 200);

  const factorsAfter = await apiJson(base, `${AUTH}/mfa/factors`, { token: user.token });
  assert.equal(factorsAfter.status, 200);
  assert.equal(factorsAfter.body.factors.length, 0);
});

test("Passkeys (WebAuthn): registo, listagem, login com cookie httpOnly e remoção", async (t) => {
  const { base } = await startApp(t);
  const user = await createUser(base, "P04");

  // Registo 2 passos
  const startReg = await apiJson(base, `${AUTH}/passkeys/register/start`, {
    method: "POST",
    token: user.token,
  });
  assert.equal(startReg.status, 200);
  assert.ok(startReg.body.challengeId);
  assert.ok(startReg.body.options.challenge);

  const verifyReg = await apiJson(base, `${AUTH}/passkeys/register/verify`, {
    method: "POST",
    token: user.token,
    body: {
      challengeId: startReg.body.challengeId,
      credential: { id: "cred-123", rawId: "cred-123", type: "public-key", response: {} },
      friendlyName: "MacBook Touch ID",
    },
  });
  assert.equal(verifyReg.status, 201);
  assert.equal(verifyReg.body.passkey.friendly_name, "MacBook Touch ID");

  const listRes = await apiJson(base, `${AUTH}/passkeys`, { token: user.token });
  assert.equal(listRes.status, 200);
  assert.equal(listRes.body.passkeys.length, 1);

  // Login com Passkey emite cookie httpOnly
  const startAuth = await apiJson(base, `${AUTH}/passkeys/login/start`, { method: "POST" });
  assert.equal(startAuth.status, 200);
  const verifyAuth = await apiJson(base, `${AUTH}/passkeys/login/verify`, {
    method: "POST",
    body: {
      challengeId: startAuth.body.challengeId,
      credential: { id: "cred-123", rawId: "cred-123", type: "public-key", response: {} },
    },
  });
  assert.equal(verifyAuth.status, 200);
  assert.equal(verifyAuth.body.user.email, user.email);
  assert.ok(verifyAuth.cookies.some((c) => c.startsWith("giro_access_token=")));

  // Remoção da Passkey
  const delRes = await apiJson(base, `${AUTH}/passkeys/${verifyReg.body.passkey.id}`, {
    method: "DELETE",
    token: user.token,
  });
  assert.equal(delRes.status, 200);

  const listAfter = await apiJson(base, `${AUTH}/passkeys`, { token: user.token });
  assert.equal(listAfter.body.passkeys.length, 0);
});
