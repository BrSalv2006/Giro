# GIRO

GIRO é uma plataforma web para gestão colaborativa de pedidos de funcionalidades e planeamento de produto. Permite aos utilizadores submeter pedidos, votar e comentar, enquanto Product Owners, Scrum Masters, programadores e administradores gerem o backlog, os sprints, o roadmap e a rastreabilidade entre requisitos e tarefas.

## Funcionalidades

- Autenticação nativa via **Supabase Auth** com cookies `httpOnly`, `SameSite=Lax` e `Secure` (em produção), além de recuperação de palavra-passe, **MFA (TOTP)**, **Passkeys (WebAuthn)** e gestão de perfil (`/perfil`).
- Gestão de pedidos de funcionalidades e pesquisa de duplicados por trigramas.
- Votação única, comentários e notificações.
- Priorização assistida por IA (`AIAdapter` + sanitização PII).
- Product Backlog e user stories.
- Planeamento e acompanhamento de sprints em formato Kanban com _roll-over_.
- Roadmap de produto, releases e dependências acíclicas.
- Matriz de rastreabilidade e auditoria cronológica (`Log` / `HistoricoPedido`).
- Controlo de acesso baseado em cinco perfis: `P01` a `P05`.
- Interface responsiva com tema claro/escuro.

## Tecnologias

- **Frontend:** React 19, React Router, Vite, Tailwind CSS, Oxlint, Oxfmt, Vitest.
- **Backend:** Node.js, Express 5, `@supabase/supabase-js`, Prisma (`@prisma/adapter-pg`), Zod, Helmet, CORS.
- **Base de dados:** PostgreSQL (Supabase) / Prisma ORM (`npm test` usa _fakes_ isolados em `test/helpers.js`).

---

## Onde está cada coisa (Mapa da Codebase)

```text
Giro/
├── .github/
│   ├── dependabot.yml                   # Atualizações semanais npm (minor/patch agrupados) e Actions
│   └── workflows/ci.yml                 # CI (prisma validate/generate, test, lint, fmt:check, build)
├── Database/
│   └── init.sql                         # DDL PostgreSQL + trigger auth.users -> public."Utilizador"
├── prisma/
│   ├── schema.prisma                    # 11 modelos e 6 enums PostgreSQL
│   └── migrations/0_init/
├── public/
│   └── favicon.svg
├── src/
│   ├── client/                          # Frontend React 19 + Vite + Tailwind CSS
│   │   ├── App.jsx                      # Router principal e rotas protegidas
│   │   ├── components/
│   │   │   ├── common/                  # Botões, campos, badges, cards, ícones, timeline
│   │   │   ├── layout/                  # AppLayout, GlobalHeader, SidebarNav, ProtectedRoute
│   │   │   └── modals/                  # NewFeatureModal, CreateStoryModal, SprintModal
│   │   ├── context/                     # AuthContext, DataContext, ModalContext, ThemeContext
│   │   ├── data/                        # constants.js, normalizers.js
│   │   ├── pages/
│   │   │   ├── auth/                    # AuthShell, LoginPage, RegisterPage, Forgot/ResetPassword
│   │   │   ├── dashboard/               # OverviewPage (Visão Geral)
│   │   │   ├── pedidos/                 # PedidosPage, PriorizacaoPage, AdvancedSearchPage
│   │   │   ├── planeamento/             # ProductBacklogPage, SprintKanbanPage, ProductRoadmapPage
│   │   │   ├── gestao/                  # TeamWorkspacePage, TraceabilityMatrixPage, ProfilePage,
│   │   │   │                            # TeamSettingsPage, NotificationsPage
│   │   │   └── index.js                 # Re-exportação central das páginas
│   │   ├── services/                    # api.js (cookies + auto-refresh), webauthn.js (Passkeys)
│   │   ├── theme/tokens.js              # Tokens de design
│   │   └── utils/cn.js
│   └── server/                          # Backend Node.js + Express 5 + Prisma + Supabase
│       ├── app.js                       # Express app, CORS, Helmet, rate-limit, montagem de rotas
│       ├── server.js                    # Arranque HTTP
│       ├── ai/adapter.js                # Integração Google Gemini + fallback heurístico
│       ├── config/env.js                # Validação Zod das variáveis de ambiente
│       ├── repositories/                # PrismaRepository e paginação
│       ├── routes/                      # auth.js, domain.js, factory.js (CRUD genérico)
│       ├── security/                    # auth.js (cookies httpOnly + Supabase getClaims + RBAC), sanitize.js
│       └── services/
│           ├── auth.service.js          # Registo, login, refresh, logout, forgot/reset password
│           ├── domain.service.js        # Fachada pública DomainService + schemas
│           └── domain/                  # schemas.js, pedidos.service.js, stories.service.js,
│                                        # sprints.service.js, planning.service.js
├── test/                                # Testes automatizados (Vitest) por US/RNF
├── .env.example
├── .oxfmtrc.json
├── .oxlintrc.json
├── index.html
├── package.json                         # Projeto único unificado (server + client)
├── prisma.config.js                     # Configuração Prisma 7 (schema e datasource)
├── README.md
└── vite.config.js
```

### Mapa rápido por funcionalidade

| Funcionalidade                    | Frontend (`src/client/`)                                           | Backend (`src/server/`)                                          | Base de Dados                                     |
| --------------------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------- | ------------------------------------------------- |
| **Auth, Sessão & Recuperação**    | `pages/auth/*`, `context/AuthContext.jsx`, `services/api.js`       | `routes/auth.js`, `services/auth.service.js`, `security/auth.js` | `auth.users`, `Utilizador`                        |
| **Pedidos, Votos, Pesquisa & IA** | `pages/pedidos/*`, `modals/NewFeatureModal.jsx`                    | `services/domain/pedidos.service.js`, `ai/adapter.js`            | `Pedido`, `Voto`, `Comentario`, `HistoricoPedido` |
| **Backlog & Sprint Kanban**       | `pages/planeamento/ProductBacklogPage.jsx`, `SprintKanbanPage.jsx` | `services/domain/stories.service.js`, `sprints.service.js`       | `UserStory`, `Sprint`                             |
| **Roadmap & Dependências**        | `pages/planeamento/ProductRoadmapPage.jsx`                         | `services/domain/planning.service.js`                            | `RoadmapRelease`, `Dependencia`                   |
| **Equipa, RBAC & Auditoria**      | `pages/gestao/*`, `pages/dashboard/OverviewPage.jsx`               | `services/domain/planning.service.js`, `routes/factory.js`       | `Utilizador`, `Notificacao`, `Log`                |

---

## Pré-requisitos

- Node.js 20 ou superior (recomendado Node 22+)
- npm
- PostgreSQL / Supabase

## Iniciar o projeto (Prisma + Supabase Auth)

```powershell
npm install
Copy-Item .env.example .env
# Preencher DATABASE_URL, SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY em .env
npm run prisma:validate
npm run prisma:generate
npm run dev
```

- `npm run dev` arranca simultaneamente a API (`http://localhost:3001`) e o Vite (`http://localhost:5173`) via `concurrently`.
- O proxy do Vite (`vite.config.js`) encaminha `/api` para `http://localhost:3001` mantendo os cookies `httpOnly` em _same-origin_.

## Usar Supabase (PostgreSQL + Auth Nativo)

1. Configure `.env` na raiz:

```text
NODE_ENV=development
PORT=3001
DATABASE_URL=postgresql://postgres.<ref>:<password>@aws-1-eu-west-1.pooler.supabase.com:6543/postgres?pgbouncer=true&sslmode=require&connect_timeout=15
SUPABASE_URL=https://<ref>.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
FRONTEND_ORIGIN=http://localhost:5173
```

2. Garanta o esquema e o trigger `on_auth_user_created` (`Database/init.sql`) aplicados no Supabase.
3. Valide e gere o cliente Prisma e arranque a aplicação:

```powershell
npm run prisma:validate
npm run prisma:generate
npm run dev
```

> Em produção, os cookies de sessão definem `Secure=true`.

## Variáveis de ambiente

| Variável                   | Obrigatória | Valor padrão            | Descrição                                                                      |
| -------------------------- | ----------: | ----------------------- | ------------------------------------------------------------------------------ |
| `NODE_ENV`                 |         Não | `development`           | `development`, `test` ou `production`                                          |
| `PORT`                     |         Não | `3001`                  | Porta de execução da API                                                       |
| `DATABASE_URL`             |         Sim | —                       | URL PostgreSQL (recomendada porta `6543` com `pgbouncer=true&sslmode=require`) |
| `SUPABASE_URL`             |         Sim | —                       | URL do projeto Supabase                                                        |
| `SUPABASE_PUBLISHABLE_KEY` |         Sim | —                       | Chave pública (_publishable_) do projeto Supabase                              |
| `FRONTEND_ORIGIN`          |         Não | `http://localhost:5173` | Origem autorizada pelo CORS (`credentials: true`)                              |
| `RATE_LIMIT_MAX`           |         Não | `100`                   | Número máximo de pedidos por IP em cada janela de 15 minutos                   |

## Comandos

```powershell
npm run dev               # Arranca servidor + cliente em paralelo (concurrently)
npm run dev:server        # Apenas API Express com recarregamento automático
npm run dev:client        # Apenas Vite dev server
npm start                 # Servidor API em produção
npm run build             # Build de produção do cliente (Vite)
npm run preview           # Pré-visualizar build de produção
npm test                  # Testes automatizados (vitest run)
npm run test:watch        # Testes em watch mode (vitest)
npm run test:ui           # Interface visual de testes (@vitest/ui)
npm run lint              # Oxlint (cliente, servidor, testes)
npm run lint:fix          # Correções automáticas com Oxlint
npm run fmt               # Formatação standard com Oxfmt
npm run fmt:check         # Verificar formatação com Oxfmt
npm run prisma:validate   # Validar prisma/schema.prisma
npm run prisma:generate   # Gerar cliente Prisma
npm run prisma:migrate    # Criar/aplicar migração em desenvolvimento
npm run prisma:deploy     # Aplicar migrações em produção
```

## CI & Dependabot

- **GitHub Actions (`.github/workflows/ci.yml`):** executa `npm ci`, `prisma:validate`, `prisma:generate`, `npm test`, `npm run lint`, `npm run fmt:check` e `npm run build` em _pushes_ e _pull requests_ para `main`.
- **Dependabot (`.github/dependabot.yml`):** agrupa atualizações semanais `minor`/`patch` de `npm` e atualizações semanais de `github-actions`.

## API

O ponto de entrada da API é `/api/v1`:

- `GET /api/v1/health` — estado do serviço.
- `/api/v1/auth` — `register`, `login`, `refresh`, `logout`, `me`, `profile`, `forgot-password`, `reset-password`, `mfa/*` e `passkeys/*`.
- `/api/v1/pedidos` — pedidos de funcionalidades, pesquisa de semelhantes, votos, comentários e IA.
- `/api/v1/user-stories` — user stories e execução Kanban.
- `/api/v1/sprints` — sprints e _roll-over_.
- `/api/v1/roadmap` e `/api/v1/dependencias` — releases e dependências acíclicas.
- `/api/v1/notifications` — notificações.
- `/api/v1/analytics` — registos de auditoria (`Log`).
- `/api/v1/users` — gestão de utilizadores e papéis RBAC.

## Perfis e permissões

| Código | Perfil        | Responsabilidade geral                         |
| ------ | ------------- | ---------------------------------------------- |
| P01    | Product Owner | Gestão do backlog, prioridade e roadmap        |
| P02    | Scrum Master  | Facilitação de sprints e gestão de planeamento |
| P03    | Programador   | Trabalho em tarefas e acompanhamento técnico   |
| P04    | Cliente Final | Submissão de pedidos e participação em votação |
| P05    | Administrador | Administração do sistema e utilizadores        |
