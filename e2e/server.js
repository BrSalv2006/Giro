import { pathToFileURL } from "node:url";
import { FakeRepo, createFakeSupabaseAuth } from "../test/fakeStore.js";
import { createApp } from "../src/server/app.js";

// Configura o ambiente de produção simulado para servir dist/ no mesmo domínio
process.env.NODE_ENV = "production";
process.env.FRONTEND_ORIGIN = "http://127.0.0.1:4173";
process.env.RATE_LIMIT_MAX = "1000";

const PORT = Number(process.env.E2E_PORT || 4173);

async function seedUser(base, { firstName, lastName, email, password, papel }, repo) {
  const res = await fetch(`${base}/api/v1/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ firstName, lastName, email, password }),
  });
  const data = await res.json();
  if (papel !== "P04") {
    await repo.update("Utilizador", data.user.id, { papel });
  }
  return { id: data.user.id, cookie: res.headers.getSetCookie?.()[0]?.split(";")[0] };
}

export async function startE2eServer(port = PORT) {
  const supabase = createFakeSupabaseAuth();
  const repo = new FakeRepo(supabase);
  const app = await createApp({ repo, supabase });

  const server = app.listen(port, "127.0.0.1");
  const base = `http://127.0.0.1:${port}`;

  await seedUser(
    base,
    {
      firstName: "Cliente",
      lastName: "Teste",
      email: "cliente@giro.test",
      password: "Password123!",
      papel: "P04",
    },
    repo,
  );

  const admin = await seedUser(
    base,
    {
      firstName: "Admin",
      lastName: "Teste",
      email: "admin@giro.test",
      password: "Password123!",
      papel: "P05",
    },
    repo,
  );

  // Semeia um pedido, sprint e user story iniciais para validar listas e quadros
  const pedidoRes = await fetch(`${base}/api/v1/pedidos`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: admin.cookie },
    body: JSON.stringify({
      titulo: "Exportar relatórios para PDF",
      descricao: "Permitir exportar os relatórios de sprint diretamente para PDF.",
      categoria: "MELHORIA",
      tags: ["relatorios", "pdf"],
    }),
  });
  const pedido = await pedidoRes.json();

  await fetch(`${base}/api/v1/pedidos/${pedido.idPedido}`, {
    method: "PATCH",
    headers: { "content-type": "application/json", cookie: admin.cookie },
    body: JSON.stringify({ estado: "APROVADO" }),
  });

  const sprintRes = await fetch(`${base}/api/v1/sprints`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: admin.cookie },
    body: JSON.stringify({
      numeroSprint: 5,
      dataInicio: "2026-12-01",
      dataFim: "2026-12-15",
      capacidadeMaxima: 20,
      estado: "ATIVO",
    }),
  });
  const sprint = await sprintRes.json();

  await fetch(`${base}/api/v1/user-stories`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: admin.cookie },
    body: JSON.stringify({
      codigo: "US01",
      titulo: "Gerar PDF do relatório mensal",
      prioridade: "ALTA",
      estimativaEsforco: 5,
      criteriosAceitacao: "Exporta tabela e métricas sem cortes.",
      idPedido: pedido.idPedido,
      idSprint: sprint.idSprint,
    }),
  });

  console.log(`Servidor E2E a escutar em ${base}`);
  return { server, base };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await startE2eServer();
}
