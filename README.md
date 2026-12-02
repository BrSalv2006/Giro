# GIRO

GIRO é uma plataforma web para gestão colaborativa de pedidos de funcionalidades e planeamento de produto. Permite aos utilizadores submeter pedidos, votar e comentar, enquanto Product Owners, Scrum Masters, programadores e administradores gerem o backlog, os sprints, o roadmap e a rastreabilidade entre requisitos e tarefas.

## Funcionalidades

- Autenticação com registo, login e controlo de sessão.
- Gestão de pedidos de funcionalidades.
- Votação e comentários em pedidos.
- Priorização assistida por IA.
- Product Backlog e user stories.
- Planeamento e acompanhamento de sprints em formato Kanban.
- Roadmap de produto e releases.
- Notificações e pesquisa avançada.
- Matriz de rastreabilidade.
- Controlo de acesso baseado em cinco perfis: P01 a P05.
- Interface responsiva com tema claro/escuro.

## Tecnologias

### Frontend

- React 19
- React Router
- Vite
- Tailwind CSS
- ESLint

### Backend

- Node.js
- Express 5
- Zod
- JSON Web Tokens
- Argon2
- Helmet e CORS
- Prisma

### Base de dados

- PostgreSQL
- Prisma ORM
- Repositório em memória para desenvolvimento e testes

## Estrutura do projeto

```text
Giro-main/
├── Frontend/       # Aplicação React/Vite
├── Backend/        # API REST em Node.js/Express
├── Database/       # Script SQL PostgreSQL e documentação
└── README.md
```

## Pré-requisitos

- Node.js 20 ou superior
- npm
- PostgreSQL opcional para o modo persistente
- Prisma CLI, instalado através das dependências do backend

## Iniciar o projeto em modo rápido

Neste modo, o backend usa armazenamento em memória. Os dados são mantidos apenas enquanto o processo estiver em execução.

### 1. Configurar o backend

```powershell
cd Backend
npm install
Copy-Item .env.example .env
```

Confirme no ficheiro `Backend/.env`:

```text
NODE_ENV=development
PORT=3001
JWT_SECRET=replace-with-at-least-32-characters
FRONTEND_ORIGIN=http://localhost:5173
REPOSITORY_MODE=memory
```

Inicie o backend:

```powershell
npm run dev
```

A API ficará disponível em `http://localhost:3001`.

### 2. Configurar o frontend

Abra um segundo terminal:

```powershell
cd Frontend
npm install
npm run dev
```

A aplicação ficará disponível em `http://localhost:5173`.

O frontend usa `/api/v1` por defeito e o proxy do Vite encaminha os pedidos para `http://localhost:3001`.

## Usar PostgreSQL e Prisma

1. Crie uma base de dados PostgreSQL chamada `giro`.
2. Configure o backend em `Backend/.env`:

```text
NODE_ENV=development
PORT=3001
DATABASE_URL=postgresql://giro:giro@localhost:5432/giro?schema=public
JWT_SECRET=replace-with-at-least-32-characters
FRONTEND_ORIGIN=http://localhost:5173
REPOSITORY_MODE=prisma
```

3. Inicialize o esquema usando uma das opções disponíveis:

### Inicialização pela migração Prisma

```powershell
cd Backend
npm run prisma:validate
npm run prisma:generate
npm run prisma:migrate
npm run dev
```

### Inicialização manual com SQL

Com uma base `giro` vazia ativa:

```powershell
psql -d giro -f Database/init.sql
```

Consulte [Database/README.md](Database/README.md) e [Backend/prisma/README.md](Backend/prisma/README.md) para detalhes sobre o esquema e as migrações.

> Em produção, `REPOSITORY_MODE=prisma` é obrigatório.

## Variáveis de ambiente do backend

| Variável | Obrigatória | Valor padrão | Descrição |
|---|---:|---|---|
| `NODE_ENV` | Não | `development` | Ambiente: `development`, `test` ou `production` |
| `PORT` | Não | `3001` | Porta de execução da API |
| `JWT_SECRET` | Sim | — | Segredo de pelo menos 32 caracteres usado nos tokens JWT |
| `FRONTEND_ORIGIN` | Não | `http://localhost:5173` | Origem autorizada pelo CORS |
| `REPOSITORY_MODE` | Não | `memory` | `memory` ou `prisma` |
| `DATABASE_URL` | Prisma | — | URL de ligação PostgreSQL |

## Comandos

### Backend

```powershell
cd Backend
npm run dev               # Servidor com recarregamento automático
npm start                 # Servidor normal
npm test                  # Testes Node
npm run lint              # Validação básica do servidor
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

O ponto de entrada da API é `/api/v1`.

Principais grupos de rotas:

- `GET /api/v1/health` — estado do serviço.
- `/api/v1/auth` — registo e login.
- `/api/v1/pedidos` — pedidos de funcionalidades.
- `/api/v1/user-stories` — user stories.
- `/api/v1/sprints` — sprints.
- `/api/v1/roadmap` — releases do roadmap.
- `/api/v1/notifications` — notificações.
- `/api/v1/analytics` — registos de atividade.
- `/api/v1/users` — utilizadores.

O recurso que usa o frontend pode ser configurado com `VITE_API_URL`. Por defeito, o frontend usa `/api/v1`.

## Perfis e permissões

| Código | Perfil | Responsabilidade geral |
|---|---|---|
| P01 | Product Owner | Gestão do backlog, prioridade e roadmap |
| P02 | Scrum Master | Facilitação de sprints e gestão de planeamento |
| P03 | Programador | Trabalho em tarefas e acompanhamento técnico |
| P04 | Cliente Final | Submissão de pedidos e participação em votação |
| P05 | Administrador | Administração do sistema e utilizadores |

## Testes

Os testes do backend cobrem API, arquitetura, autenticação/RBAC, regras de domínio e estado de saúde:

```powershell
cd Backend
npm test
```
