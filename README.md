# GIRO

GIRO é uma plataforma web para gestão colaborativa de pedidos de funcionalidades e planeamento de produto. Permite aos utilizadores submeter pedidos, votar e comentar, enquanto Product Owners, Scrum Masters, programadores e administradores gerem o backlog, os sprints, o roadmap e a rastreabilidade entre requisitos e tarefas.

## Funcionalidades

- Autenticação nativa via **Supabase Auth** com cookies `httpOnly`, `SameSite=Lax` e `Secure` (em produção), além de recuperação de palavra-passe.
- Gestão de pedidos de funcionalidades e pesquisa de duplicados por trigramas.
- Votação única, comentários e notificações.
- Priorização assistida por IA (`AIAdapter` + sanitização PII).
- Product Backlog e user stories.
- Planeamento e acompanhamento de sprints em formato Kanban com *roll-over*.
- Roadmap de produto, releases e dependências acíclicas.
- Matriz de rastreabilidade e auditoria cronológica (`Log` / `HistoricoPedido`).
- Controlo de acesso baseado em cinco perfis: `P01` a `P05`.
- Interface responsiva com tema claro/escuro.

## Tecnologias

- **Frontend:** React 19, React Router, Vite, Tailwind CSS, ESLint.
- **Backend:** Node.js, Express 5, `@supabase/supabase-js`, Prisma, Zod, Argon2, Helmet, CORS.
- **Base de dados:** PostgreSQL (Supabase) / Prisma ORM + repositório em memória para desenvolvimento e testes.

---

## Onde está cada coisa (Mapa da Codebase)

```text
Giro/
├── Backend/
│   ├── prisma/
│   │   ├── schema.prisma                # 11 modelos e 6 enums PostgreSQL
│   │   └── migrations/0_init/
│   ├── src/
│   │   ├── app.js                       # Express app, CORS, Helmet, rate-limit, montagem de rotas
│   │   ├── server.js                    # Arranque HTTP
│   │   ├── ai/adapter.js                # Integração Google Gemini + fallback heurístico
│   │   ├── config/env.js                # Validação Zod das variáveis de ambiente
│   │   ├── repositories/                # PrismaRepository, MemoryRepository, paginação
│   │   ├── routes/                      # auth.js, domain.js, factory.js (CRUD genérico)
│   │   ├── security/                    # auth.js (cookies httpOnly + JWT/JWKS + RBAC), sanitize.js
│   │   └── services/
│   │       ├── auth.service.js          # Registo, login, refresh, logout, forgot/reset password
│   │       ├── domain.service.js        # Fachada pública DomainService + schemas
│   │       └── domain/                  # schemas.js, pedidos.service.js, stories.service.js,
│   │                                    # sprints.service.js, planning.service.js
│   └── test/                            # Testes automatizados (node --test) por US/RNF
├── Frontend/
│   └── src/
│       ├── App.jsx                      # Router principal e rotas protegidas
│       ├── components/
│       │   ├── common/                  # Botões, campos, badges, cards, ícones, timeline
│       │   ├── layout/                  # AppLayout, GlobalHeader, SidebarNav, ProtectedRoute
│       │   └── modals/                  # NewFeatureModal, CreateStoryModal, SprintModal
│       ├── context/                     # AuthContext, DataContext, ModalContext, ThemeContext
│       ├── data/                        # constants.js, heuristics.js, normalizers.js
│       ├── pages/
│       │   ├── auth/                    # AuthShell, LoginPage, RegisterPage, Forgot/ResetPassword
│       │   ├── dashboard/               # OverviewPage (Visão Geral)
│       │   ├── pedidos/                 # PedidosPage, PriorizacaoPage, AdvancedSearchPage
│       │   ├── planeamento/             # ProductBacklogPage, SprintKanbanPage, ProductRoadmapPage
│       │   ├── gestao/                  # TeamWorkspacePage, TraceabilityMatrixPage,
│       │   │                            # TeamSettingsPage, NotificationsPage
│       │   └── index.js                 # Re-exportação central das páginas
│       ├── services/api.js              # Fetch com credentials: 'include' e auto-refresh
│       ├── theme/tokens.js              # Tokens de design
│       └── utils/cn.js
├── Database/
│   └── init.sql                         # DDL PostgreSQL + trigger auth.users -> public."Utilizador"
└── README.md
```

### Mapa rápido por funcionalidade

| Funcionalidade | Frontend | Backend | Base de Dados |
|---|---|---|---|
| **Auth, Sessão & Recuperação** | `pages/auth/*`, `context/AuthContext.jsx`, `services/api.js` | `routes/auth.js`, `services/auth.service.js`, `security/auth.js` | `auth.users`, `Utilizador` |
| **Pedidos, Votos, Pesquisa & IA** | `pages/pedidos/*`, `data/heuristics.js`, `modals/NewFeatureModal.jsx` | `services/domain/pedidos.service.js`, `ai/adapter.js` | `Pedido`, `Voto`, `Comentario`, `HistoricoPedido` |
| **Backlog & Sprint Kanban** | `pages/planeamento/ProductBacklogPage.jsx`, `SprintKanbanPage.jsx` | `services/domain/stories.service.js`, `sprints.service.js` | `UserStory`, `Sprint` |
| **Roadmap & Dependências** | `pages/planeamento/ProductRoadmapPage.jsx` | `services/domain/planning.service.js` | `RoadmapRelease`, `Dependencia` |
| **Equipa, RBAC & Auditoria** | `pages/gestao/*`, `pages/dashboard/OverviewPage.jsx` | `services/domain/planning.service.js`, `routes/factory.js` | `Utilizador`, `Notificacao`, `Log` |

---

## Pré-requisitos

- Node.js 20 ou superior
- npm
- PostgreSQL / Supabase (opcional se correr em `REPOSITORY_MODE=memory`)

## Iniciar o projeto em modo rápido (`memory`)

Neste modo, o backend usa armazenamento em memória e JWT local.

### 1. Configurar o backend

```powershell
cd Backend
npm install
Copy-Item .env.example .env
npm run dev
```

A API ficará disponível em `http://localhost:3001`.

### 2. Configurar o frontend

```powershell
cd Frontend
npm install
npm run dev
```

A aplicação ficará disponível em `http://localhost:5173`. O proxy do Vite (`Frontend/vite.config.js`) encaminha `/api` para `http://localhost:3001` mantendo os cookies `httpOnly` em *same-origin*.

## Usar Supabase (PostgreSQL + Auth Nativo)

1. Configure `Backend/.env`:

```text
NODE_ENV=development
PORT=3001
DATABASE_URL=postgresql://postgres.<ref>:<password>@aws-1-eu-west-1.pooler.supabase.com:6543/postgres?pgbouncer=true&sslmode=require&connect_timeout=15
SUPABASE_URL=https://<ref>.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
JWT_SECRET=replace-with-at-least-32-characters
FRONTEND_ORIGIN=http://localhost:5173
REPOSITORY_MODE=prisma
```

2. Garanta o esquema e o trigger `on_auth_user_created` (`Database/init.sql`) aplicados no Supabase.
3. Valide e gere o cliente Prisma e arranque o servidor:

```powershell
cd Backend
npm run prisma:validate
npm run prisma:generate
npm run dev
```

> Em produção, `REPOSITORY_MODE=prisma` é obrigatório e os cookies definem `Secure=true`.

## Variáveis de ambiente do backend

| Variável | Obrigatória | Valor padrão | Descrição |
|---|---:|---|---|
| `NODE_ENV` | Não | `development` | `development`, `test` ou `production` |
| `PORT` | Não | `3001` | Porta de execução da API |
| `SUPABASE_URL` | Condicional | — | URL do projeto Supabase (obrigatória para Supabase Auth) |
| `SUPABASE_PUBLISHABLE_KEY` | Condicional | — | Chave pública (*publishable*) do projeto Supabase |
| `JWT_SECRET` | Condicional | — | Segredo (≥ 32 chars) usado em `memory`/`test` quando Supabase não está ativo |
| `FRONTEND_ORIGIN` | Não | `http://localhost:5173` | Origem autorizada pelo CORS (`credentials: true`) |
| `REPOSITORY_MODE` | Não | `memory` | `memory` ou `prisma` |
| `DATABASE_URL` | Prisma | — | URL PostgreSQL (recomendada porta `6543` com `pgbouncer=true&sslmode=require`) |

## Comandos

### Backend

```powershell
cd Backend
npm run dev               # Servidor com recarregamento automático
npm start                 # Servidor normal
npm test                  # Testes Node (node --test)
npm run lint              # Validação sintática do servidor
npm run prisma:validate   # Validar schema.prisma
npm run prisma:generate   # Gerar cliente Prisma
npm run prisma:migrate    # Criar/aplicar migração em desenvolvimento
npm run prisma:deploy     # Aplicar migrações em produção
```

### Frontend

```powershell
cd Frontend
npm run dev     # Servidor de desenvolvimento
npm run build   # Build de produção
npm run preview # Pré-visualizar build de produção
npm run lint    # Executar ESLint
```

## API

O ponto de entrada da API é `/api/v1`:

- `GET /api/v1/health` — estado do serviço.
- `/api/v1/auth` — `register`, `login`, `refresh`, `logout`, `me`, `forgot-password`, `reset-password`.
- `/api/v1/pedidos` — pedidos de funcionalidades, pesquisa de semelhantes, votos, comentários e IA.
- `/api/v1/user-stories` — user stories e execução Kanban.
- `/api/v1/sprints` — sprints e *roll-over*.
- `/api/v1/roadmap` e `/api/v1/dependencias` — releases e dependências acíclicas.
- `/api/v1/notifications` — notificações.
- `/api/v1/analytics` — registos de auditoria (`Log`).
- `/api/v1/users` — gestão de utilizadores e papéis RBAC.

## Perfis e permissões

| Código | Perfil | Responsabilidade geral |
|---|---|---|
| P01 | Product Owner | Gestão do backlog, prioridade e roadmap |
| P02 | Scrum Master | Facilitação de sprints e gestão de planeamento |
| P03 | Programador | Trabalho em tarefas e acompanhamento técnico |
| P04 | Cliente Final | Submissão de pedidos e participação em votação |
| P05 | Administrador | Administração do sistema e utilizadores |
