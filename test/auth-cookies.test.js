import { test } from "vitest";
import assert from "node:assert/strict";
import { startApp, createUser } from "./helpers.js";

test("Auth cookies httpOnly, SameSite=Lax, /auth/me e /auth/logout", async (t) => {
  const { base } = await startApp(t);
  const user = await createUser(base, "P04");

  const loginRes = await fetch(`${base}/api/v1/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: user.email, password: user.password }),
  });
  assert.equal(loginRes.status, 200);

  const setCookies = loginRes.headers.getSetCookie();
  const accessCookie = setCookies.find((c) => c.startsWith("giro_access_token="));
  assert.ok(accessCookie, "devia definir cookie giro_access_token");
  assert.match(accessCookie, /HttpOnly/i);
  assert.match(accessCookie, /SameSite=Lax/i);
  assert.match(accessCookie, /Path=\/api\/v1/i);

  const cookiePair = accessCookie.split(";")[0];
  const token = cookiePair.slice("giro_access_token=".length);
  const bearerRes = await fetch(`${base}/api/v1/auth/me`, {
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(bearerRes.status, 401, "Bearer sem cookie deve ser rejeitado");

  const meRes = await fetch(`${base}/api/v1/auth/me`, {
    headers: { cookie: cookiePair },
  });
  assert.equal(meRes.status, 200);
  const meBody = await meRes.json();
  assert.equal(meBody.user.email, user.email);
  assert.equal(meBody.user.papel, "P04");

  const logoutRes = await fetch(`${base}/api/v1/auth/logout`, { method: "POST" });
  assert.equal(logoutRes.status, 204);
  const cleared = logoutRes.headers.getSetCookie().join("; ");
  assert.match(cleared, /giro_access_token=;/);
});
