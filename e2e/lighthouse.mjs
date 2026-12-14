import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import lighthouse from "lighthouse";
import { startE2eServer } from "./server.js";

const PORT = 4174;
const DEBUG_PORT = 9222;
const REPORT_DIR = resolve(process.cwd(), "lighthouse-report");

const ROUTES = [
  { path: "/login", protected: false },
  { path: "/", protected: true },
  { path: "/pedidos", protected: true },
  { path: "/notificacoes", protected: true },
  { path: "/sprint", protected: true },
  { path: "/perfil", protected: true },
];

const MIN_SCORES = {
  performance: 55,
  accessibility: 90,
  "best-practices": 85,
  seo: 80,
};

async function getAuthCookie(base) {
  const res = await fetch(`${base}/api/v1/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "admin@giro.test", password: "Password123!" }),
  });
  if (!res.ok) throw new Error(`Falha no login para Lighthouse: ${res.status}`);
  return res.headers.getSetCookie?.()[0]?.split(";")[0] ?? "";
}

async function runAudit(route, base, cookie) {
  const flags = {
    port: DEBUG_PORT,
    output: ["html", "json"],
    logLevel: "error",
    onlyCategories: ["performance", "accessibility", "best-practices", "seo"],
    formFactor: "desktop",
    screenEmulation: {
      mobile: false,
      width: 1350,
      height: 940,
      deviceScaleFactor: 1,
      disabled: false,
    },
    extraHeaders: route.protected && cookie ? { Cookie: cookie } : undefined,
  };
  const result = await lighthouse(`${base}${route.path}`, flags);
  const slug = route.path === "/" ? "overview" : route.path.slice(1).replace(/\W+/g, "-");
  writeFileSync(resolve(REPORT_DIR, `${slug}.html`), result.report[0]);

  const scores = Object.fromEntries(
    Object.entries(result.lhr.categories).map(([key, cat]) => [
      key,
      Math.round((cat.score ?? 0) * 100),
    ]),
  );
  return { route: route.path, scores };
}

async function main() {
  mkdirSync(REPORT_DIR, { recursive: true });
  const { server, base } = await startE2eServer(PORT);
  const browser = await chromium.launch({ args: [`--remote-debugging-port=${DEBUG_PORT}`] });

  try {
    const cookie = await getAuthCookie(base);
    // Execução sequencial porque o Lighthouse partilha a mesma instância Chromium na porta 9222
    const summaries = await ROUTES.reduce(
      (chain, route) => chain.then(async (acc) => [...acc, await runAudit(route, base, cookie)]),
      Promise.resolve([]),
    );

    writeFileSync(resolve(REPORT_DIR, "summary.json"), JSON.stringify(summaries, null, 2));
    console.table(
      summaries.map((item) => ({
        Rota: item.route,
        Performance: item.scores.performance,
        Accessibility: item.scores.accessibility,
        BestPractices: item.scores["best-practices"],
        SEO: item.scores.seo,
      })),
    );

    const failures = summaries.flatMap(({ route, scores }) =>
      Object.entries(MIN_SCORES)
        .filter(([cat, min]) => (scores[cat] ?? 0) < min)
        .map(([cat, min]) => `${route} ${cat}: ${scores[cat]} < ${min}`),
    );
    if (failures.length > 0) {
      throw new Error(`Lighthouse abaixo do mínimo:\n${failures.join("\n")}`);
    }
  } finally {
    await browser.close();
    server.close();
    server.closeAllConnections?.();
  }
}

await main();
