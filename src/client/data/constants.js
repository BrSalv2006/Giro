export const SESSION_MESSAGES_KEY = "giro_workspace_messages_v1";
export const WORKSPACE_CONFIG_KEY = "giro_workspace_config_v1";

export const DEFAULT_WORKSPACE_CONFIG = {
  projectName: "Plataforma de Produto",
  teamName: "Equipa Principal",
  visibility: "Privada · Apenas membros",
  timezone: "Europa/Lisboa (GMT+0)",
  description: "Equipa responsável pela evolução contínua, priorização e entregas do produto.",
};

export function loadWorkspaceConfig() {
  try {
    const raw = localStorage.getItem(WORKSPACE_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        return { ...DEFAULT_WORKSPACE_CONFIG, ...parsed };
      }
    }
  } catch {
    // Ignora erros de armazenamento local
  }
  return DEFAULT_WORKSPACE_CONFIG;
}

export const PEDIDO_STATUS = {
  SUBMETIDO: "pending",
  EM_ANALISE: "analysis",
  APROVADO: "approved",
  PLANEADO: "planned",
  EM_DESENVOLVIMENTO: "development",
  CONCLUIDO: "complete",
  REJEITADO: "rejected",
};

export const BACKEND_PEDIDO_STATUS = {
  pending: "SUBMETIDO",
  analysis: "EM_ANALISE",
  approved: "APROVADO",
  planned: "PLANEADO",
  development: "EM_DESENVOLVIMENTO",
  complete: "CONCLUIDO",
  rejected: "REJEITADO",
};

export const STORY_STATUS = {
  BACKLOG: "todo",
  TODO: "todo",
  EM_PROGRESSO: "in_progress",
  EM_REVISAO: "review",
  CONCLUIDO: "done",
  BLOQUEADO: "blocked",
};

export const BACKEND_STORY_STATUS = {
  todo: "TODO",
  in_progress: "EM_PROGRESSO",
  review: "EM_REVISAO",
  done: "CONCLUIDO",
  blocked: "BLOQUEADO",
};

export const ROLE_SCOPE_MAP = {
  PRODUCT_OWNER: "Gestão do Backlog, priorização e aprovação de pedidos",
  SCRUM_MASTER: "Facilitação ágil, remoção de impedimentos e roadmap",
  DEVELOPER: "Implementação técnica no Sprint, testes e estimativas",
  CLIENT: "Submissão de sugestões, votação única e comentários",
  ADMIN: "Gestão de contas RBAC, segurança e auditoria do sistema",
};

export const WORKSPACE_CHANNELS = [
  {
    id: "geral",
    name: "geral",
    description: "Alinhamento diário da equipa, avisos gerais e decisões de produto.",
    unread: 0,
  },
  {
    id: "sprint-planning",
    name: "sprint-planning",
    description: "Planeamento de sprints, estimativas em Story Points e capacidade da equipa.",
    unread: 0,
  },
  {
    id: "bloqueios",
    name: "bloqueios",
    description: "Registo rápido de impedimentos técnicos e acompanhamento pelo Scrum Master.",
    unread: 0,
  },
];

export const EMPTY_MESSAGES = {
  geral: [],
  "sprint-planning": [],
  bloqueios: [],
};

export function loadInitialMessages() {
  try {
    const raw = sessionStorage.getItem(SESSION_MESSAGES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") return parsed;
    }
  } catch {
    // Ignora erros de armazenamento local
  }
  return EMPTY_MESSAGES;
}

export const CATEGORY_CODE_REF = {
  BUG: "src/client/components/common",
  MELHORIA: "src/client/pages/pedidos/PedidosPage.jsx",
  NOVA_FUNCIONALIDADE: "src/client/pages/pedidos/PriorizacaoPage.jsx",
};
