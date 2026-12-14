import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { loginAs } from "./helpers.js";

const PUBLIC_ROUTES = ["/login", "/register", "/forgot-password", "/reset-password"];
const PROTECTED_ROUTES = [
  "/",
  "/pedidos",
  "/priorizacao",
  "/backlog",
  "/sprint",
  "/roadmap",
  "/team",
  "/rastreabilidade",
  "/notificacoes",
  "/pesquisa",
  "/perfil",
  "/definicoes",
];

async function setThemeMode(page, theme) {
  await page.evaluate((mode) => {
    localStorage.setItem("giro_theme_v1", mode);
    document.documentElement.classList.toggle("dark", mode === "dark");
    document.documentElement.style.colorScheme = mode;
  }, theme);
}

async function assertNoSeriousA11yViolations(page, route, theme) {
  await page.goto(route);
  await setThemeMode(page, theme);
  await page.waitForLoadState("networkidle");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  const blocking = results.violations.filter((v) => ["critical", "serious"].includes(v.impact));
  expect(
    blocking,
    `Violações WCAG 2.1 AA (${theme}) em ${route}: ${JSON.stringify(blocking.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })))}`,
  ).toEqual([]);
}

for (const theme of ["light", "dark"]) {
  test.describe(`RNF-USA-02 — Auditoria WCAG 2.1 AA (${theme})`, () => {
    for (const route of PUBLIC_ROUTES) {
      test(`rota pública ${route}`, async ({ page }) => {
        await assertNoSeriousA11yViolations(page, route, theme);
      });
    }

    test("todas as rotas protegidas passam sem violações críticas ou sérias", async ({ page }) => {
      await loginAs(page, "admin@giro.test");

      await PROTECTED_ROUTES.reduce(
        (chain, route) => chain.then(() => assertNoSeriousA11yViolations(page, route, theme)),
        Promise.resolve(),
      );
    });
  });
}
