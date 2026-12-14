import { getRoleCode, getRoleLabel, normalizeRoleKey } from "../context/authConstants.js";
import { PEDIDO_STATUS, ROLE_SCOPE_MAP, STORY_STATUS } from "./constants.js";

export function normalizeSprintRecord(sprint) {
  return {
    idSprint: sprint.idSprint,
    numeroSprint: Number(sprint.numeroSprint),
    dataInicio: sprint.dataInicio,
    dataFim: sprint.dataFim,
    capacidadeMaxima: sprint.capacidadeMaxima != null ? Number(sprint.capacidadeMaxima) : null,
    estado: sprint.estado || "PLANEADO",
    userStories: Array.isArray(sprint.userStories) ? sprint.userStories : [],
  };
}

export function normalizeUserRecord(user) {
  const roleKey = normalizeRoleKey(user.papel);
  const roleCode = getRoleCode(user.papel);
  return {
    id: user.idUtilizador,
    name: user.nome || "Utilizador",
    email: user.email || "",
    role: roleKey,
    roleCode,
    active: Boolean(user.ativo ?? true),
    scope: ROLE_SCOPE_MAP[roleKey] || "Membro da plataforma GIRO",
  };
}

export function normalizeCommentRecord(comment) {
  const authorName = comment.utilizador?.nome || "Utilizador";
  const authorRole = comment.utilizador?.papel || "";
  return {
    id: comment.idComentario || `cmt-${Date.now()}`,
    content: comment.conteudo || "",
    createdAt: comment.dataCriacao || new Date().toISOString(),
    authorName,
    authorRole,
  };
}

export function normalizePedidoRecord(pedido) {
  const authorName = pedido.autor?.nome || "Utilizador";
  const authorRole = pedido.autor?.papel || "";
  return {
    id: pedido.idPedido,
    title: pedido.titulo || "",
    description: pedido.descricao || "",
    category: pedido.categoria || "NOVA_FUNCIONALIDADE",
    status: PEDIDO_STATUS[pedido.estado] || "pending",
    backendStatus: pedido.estado || "SUBMETIDO",
    effort: pedido.esforcoEstimado ?? null,
    impact: pedido.impactoNegocio ?? null,
    voteCount: pedido.votos?.length ?? 0,
    votedBy: pedido.votos?.map((voto) => voto.idUtilizador) || [],
    tags: pedido.tags || [],
    createdAt: pedido.dataCriacao || new Date().toISOString(),
    author: {
      name: authorName,
      role: authorRole,
      avatar: authorName.slice(0, 2).toUpperCase() || "US",
    },
    linkedStoryId: pedido.userStories?.[0]?.codigoUs || null,
    aiRecommendation: pedido.aiRecommendation || null,
    aiConfidence: pedido.aiConfidence || null,
    comments: Array.isArray(pedido.comentarios)
      ? pedido.comentarios.map(normalizeCommentRecord)
      : [],
    history: pedido.historico || [],
  };
}

export function normalizeLogRecord(log, usersList = []) {
  const matchedUser = usersList.find((u) => u.id === log.idUtilizador);
  return {
    id: log.idLog,
    action: log.acao || "ACAO_SISTEMA",
    resource: log.recurso || "Sistema",
    details: log.detalhes || null,
    timestamp: log.dataHora || new Date().toISOString(),
    userId: log.idUtilizador || null,
    userName: log.utilizador?.nome || matchedUser?.name || "Sistema",
    userRole: log.utilizador?.papel || matchedUser?.roleCode || "",
  };
}

export function deriveStoryPriority(story) {
  if (story.prioridade) return story.prioridade;
  const impact = Number(story.pedido?.impactoNegocio ?? 0);
  const points = Number(story.storyPoints ?? 0);
  if (impact >= 9 || points >= 8) return "Alta";
  if (story.pedido?.impactoNegocio != null && impact <= 4 && points <= 2) return "Baixa";
  return "Média";
}

export function deriveStoryEpic(story) {
  if (story.epico) return story.epico;
  const categoria = story.pedido?.categoria;
  if (categoria === "BUG") return "Qualidade & Segurança";
  if (categoria === "MELHORIA") return "Backlog & IA";
  return "Gestão de Pedidos";
}

export function mapNotificationCategoryAndType(tipo) {
  switch (tipo) {
    case "BLOQUEIO_TAREFA":
      return { category: "bloqueios", type: "blocker" };
    case "NOVO_COMENTARIO":
    case "MENCAO":
      return { category: "mencoes", type: "mention" };
    case "ALTERACAO_ESTADO":
    default:
      return { category: "decisoes", type: "status" };
  }
}

export function computeNotificationTimeGroup(dateValue) {
  if (!dateValue) return "HOJE";
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "HOJE";
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dateStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((todayStart - dateStart) / 86400000);
  if (diffDays <= 0) return "HOJE";
  if (diffDays === 1) return "ONTEM";
  return "ESTA SEMANA";
}

export function formatSprintDateRange(startValue, endValue) {
  if (!startValue || !endValue) return "Sem datas definidas";
  const start = new Date(startValue);
  const end = new Date(endValue);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return "Sem datas definidas";
  const sameMonth =
    start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear();
  if (sameMonth) {
    const monthYear = end.toLocaleDateString("pt-PT", { month: "short", year: "numeric" });
    return `${start.getDate()}–${end.getDate()} ${monthYear}`;
  }
  const startStr = start.toLocaleDateString("pt-PT", { day: "2-digit", month: "short" });
  const endStr = end.toLocaleDateString("pt-PT", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  return `${startStr} – ${endStr}`;
}

export function formatShortDate(dateValue) {
  if (!dateValue) return "—";
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("pt-PT", { day: "2-digit", month: "short" });
}

export function normalizeStoryRecord(story) {
  return {
    id: story.codigoUs,
    backendId: story.idTarefa,
    title: story.titulo,
    description: story.descricao,
    acceptanceCriteria:
      typeof story.criteriosAceitacao === "string"
        ? story.criteriosAceitacao
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean)
        : [],
    target: story.sprint?.numeroSprint
      ? `Sprint ${story.sprint.numeroSprint}`
      : "Backlog do produto",
    sprint: story.idSprint ? `sprint-${story.sprint?.numeroSprint || story.idSprint}` : null,
    sprintId: story.idSprint || null,
    status: STORY_STATUS[story.estadoTecnico] || "todo",
    backendStatus: story.estadoTecnico,
    priority: deriveStoryPriority(story),
    epic: deriveStoryEpic(story),
    points: story.storyPoints || null,
    effort: story.tempoRegistado || null,
    assignee: story.responsavel
      ? {
          name: story.responsavel.nome,
          initials: story.responsavel.nome
            .split(" ")
            .map((part) => part[0])
            .join("")
            .slice(0, 2)
            .toUpperCase(),
          role: getRoleLabel(story.responsavel.papel),
        }
      : null,
    impediment: story.estadoTecnico === "BLOQUEADO",
    linkedPedidoId: story.idPedido,
    pedidoCode: story.pedido?.idPedido,
    releaseId: story.idRelease,
    createdAt: story.dataCriacao,
  };
}

export function normalizeNotificationRecord(notification) {
  const { category, type } = mapNotificationCategoryAndType(notification.tipo);
  return {
    id: notification.idNotificacao,
    title: notification.tipo,
    description: notification.mensagem,
    category,
    type,
    read: notification.lida,
    createdAt: notification.dataCriacao,
    timeGroup: computeNotificationTimeGroup(notification.dataCriacao),
    timestamp: notification.dataCriacao
      ? new Date(notification.dataCriacao).toLocaleDateString("pt-PT")
      : "Agora",
    refCode: notification.idPedido || "GIRO",
    assignee: notification.utilizador?.nome || "Equipa",
    author: notification.utilizador
      ? {
          name: notification.utilizador.nome,
          initials: notification.utilizador.nome.slice(0, 2).toUpperCase(),
        }
      : null,
  };
}
