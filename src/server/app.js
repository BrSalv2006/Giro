import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import { createClient } from "@supabase/supabase-js";
import { getEnv } from "./config/env.js";
import { createRepository } from "./repositories/index.js";
import { authenticate, requireRoles } from "./security/auth.js";
import { authRoutes } from "./routes/auth.js";
import { resourceRouter } from "./routes/factory.js";
import { authService } from "./services/auth.service.js";
import { domainService } from "./services/domain.service.js";
import { domainRoutes } from "./routes/domain.js";
import { AIAdapter } from "./ai/adapter.js";

export async function createApp({ env = getEnv(), repo, supabase } = {}) {
  const resolvedRepo = repo ?? (await createRepository());
  const resolvedSupabase =
    supabase ??
    createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  const app = express();
  if (env.NODE_ENV === "production") app.set("trust proxy", 1);
  app.use(helmet());
  app.use(cors({ origin: env.FRONTEND_ORIGIN, credentials: true }));
  app.use(express.json({ limit: "100kb" }));
  app.use(
    "/api",
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: Number(process.env.RATE_LIMIT_MAX || 100),
      standardHeaders: true,
      legacyHeaders: false,
    }),
  );
  app.get("/api/v1/health", (req, res) => res.json({ status: "ok", service: "giro-backend" }));

  const auth = authenticate({ supabase: resolvedSupabase, repo: resolvedRepo });
  app.use("/api/v1/auth", authRoutes(authService(resolvedRepo, env, resolvedSupabase), auth, env));
  app.use(
    "/api/v1",
    domainRoutes({
      auth,
      repo: resolvedRepo,
      service: domainService(resolvedRepo, new AIAdapter()),
    }),
  );

  const routes = {
    pedidos: ["Pedido", ["P01", "P02", "P03", "P04", "P05"], { readOnly: true }],
    "user-stories": ["UserStory", ["P01", "P02", "P03", "P05"], { readOnly: true }],
    sprints: ["Sprint", ["P01", "P02", "P03", "P05"], { readOnly: true }],
    roadmap: ["RoadmapRelease", ["P01", "P02", "P03", "P05"], { readOnly: true }],
    analytics: ["Log", ["P01", "P02", "P03", "P05"], { writeAuth: [requireRoles("P05")] }],
    users: ["Utilizador", ["P01", "P02", "P05"], { writeAuth: [requireRoles("P05")] }],
  };

  for (const [path, [model, roles, options = {}]] of Object.entries(routes)) {
    app.use(
      `/api/v1/${path}`,
      resourceRouter({
        repo: resolvedRepo,
        model,
        auth: [auth, requireRoles(...roles)],
        ...options,
      }),
    );
  }

  const distDir = resolve(dirname(fileURLToPath(import.meta.url)), "../../dist");
  const indexHtml = resolve(distDir, "index.html");
  if (env.NODE_ENV === "production" && existsSync(indexHtml)) {
    // Em produção serve a SPA compilada no mesmo domínio para preservar cookies httpOnly e Passkeys
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method === "GET" && !req.path.startsWith("/api/")) {
        return res.sendFile(indexHtml);
      }
      return next();
    });
  }

  app.use((err, req, res, _next) => {
    if (err.name === "ZodError")
      return res.status(400).json({ error: "Dados inválidos", details: err.issues });
    const status = err.status ?? 500;
    if (status >= 500) console.error(err);
    return res
      .status(status)
      .json({ error: status >= 500 ? "Erro interno do servidor" : err.message });
  });
  return app;
}
