import { getRoleCode, normalizeRoleKey } from '../context/authConstants.js'
import { PEDIDO_STATUS, ROLE_SCOPE_MAP } from './constants.js'

export function normalizeSprintRecord(sprint) {
  return {
    idSprint: sprint.idSprint || sprint.id,
    numeroSprint: Number(sprint.numeroSprint),
    dataInicio: sprint.dataInicio,
    dataFim: sprint.dataFim,
    capacidadeMaxima: sprint.capacidadeMaxima != null ? Number(sprint.capacidadeMaxima) : null,
    estado: sprint.estado || 'PLANEADO',
    userStories: Array.isArray(sprint.userStories) ? sprint.userStories : [],
  }
}

export function normalizeUserRecord(user) {
  const roleKey = normalizeRoleKey(user.papel || user.role)
  const roleCode = getRoleCode(user.papel || user.role)
  return {
    id: user.idUtilizador || user.id,
    name: user.nome || user.name || 'Utilizador',
    email: user.email || '',
    role: roleKey,
    roleCode,
    active: user.ativo !== undefined ? Boolean(user.ativo) : user.active !== false,
    scope: user.scope || ROLE_SCOPE_MAP[roleKey] || 'Membro da plataforma GIRO',
  }
}

export function normalizeCommentRecord(comment) {
  const authorName = comment.utilizador?.nome || comment.authorName || 'Utilizador'
  const authorRole = comment.utilizador?.papel || comment.authorRole || ''
  return {
    id: comment.idComentario || comment.id || `cmt-${Date.now()}`,
    content: comment.conteudo || comment.content || '',
    createdAt: comment.dataCriacao || comment.createdAt || new Date().toISOString(),
    authorName,
    authorRole,
  }
}

export function normalizePedidoRecord(pedido) {
  const authorName = pedido.autor?.nome || pedido.author?.name || 'Utilizador'
  const authorRole = pedido.autor?.papel || pedido.author?.role || ''
  return {
    id: pedido.idPedido || pedido.id,
    title: pedido.titulo || pedido.title || '',
    description: pedido.descricao || pedido.description || '',
    category: pedido.categoria || pedido.category || 'NOVA_FUNCIONALIDADE',
    status: PEDIDO_STATUS[pedido.estado] || pedido.status || 'pending',
    backendStatus: pedido.estado || pedido.backendStatus || 'SUBMETIDO',
    effort: pedido.esforcoEstimado ?? pedido.effort ?? null,
    impact: pedido.impactoNegocio ?? pedido.impact ?? null,
    voteCount: pedido.votos?.length ?? pedido.voteCount ?? 0,
    votedBy: pedido.votos?.map((voto) => voto.idUtilizador) || pedido.votedBy || [],
    tags: pedido.tags || [],
    createdAt: pedido.dataCriacao || pedido.createdAt || new Date().toISOString(),
    author: {
      name: authorName,
      role: authorRole,
      avatar: pedido.author?.avatar || authorName.slice(0, 2).toUpperCase() || 'US',
    },
    linkedStoryId: pedido.userStories?.[0]?.codigoUs || pedido.linkedStoryId || null,
    aiRecommendation: pedido.aiRecommendation || null,
    aiConfidence: pedido.aiConfidence || null,
    comments: Array.isArray(pedido.comentarios)
      ? pedido.comentarios.map(normalizeCommentRecord)
      : Array.isArray(pedido.comments)
      ? pedido.comments.map(normalizeCommentRecord)
      : [],
    history: pedido.historico || pedido.history || [],
  }
}

export function normalizeLogRecord(log, usersList = []) {
  const matchedUser = usersList.find((u) => u.id === log.idUtilizador)
  return {
    id: log.idLog || log.id,
    action: log.acao || log.action || 'ACAO_SISTEMA',
    resource: log.recurso || log.resource || 'Sistema',
    details: log.detalhes || log.details || null,
    timestamp: log.dataHora || log.timestamp || new Date().toISOString(),
    userId: log.idUtilizador || log.userId || null,
    userName: log.utilizador?.nome || matchedUser?.name || log.userName || 'Sistema',
    userRole: log.utilizador?.papel || matchedUser?.roleCode || log.userRole || '',
  }
}

export function deriveStoryPriority(story) {
  if (story.prioridade) return story.prioridade
  const impact = Number(story.pedido?.impactoNegocio ?? 0)
  const points = Number(story.storyPoints ?? 0)
  if (impact >= 9 || points >= 8) return 'Alta'
  if (story.pedido?.impactoNegocio != null && impact <= 4 && points <= 2) return 'Baixa'
  return 'Média'
}

export function deriveStoryEpic(story) {
  if (story.epico) return story.epico
  const categoria = story.pedido?.categoria
  if (categoria === 'BUG') return 'Qualidade & Segurança'
  if (categoria === 'MELHORIA') return 'Backlog & IA'
  return 'Gestão de Pedidos'
}

export function mapNotificationCategoryAndType(tipo) {
  switch (tipo) {
    case 'BLOQUEIO_TAREFA':
      return { category: 'bloqueios', type: 'blocker' }
    case 'NOVO_COMENTARIO':
    case 'MENCAO':
      return { category: 'mencoes', type: 'mention' }
    case 'ALTERACAO_ESTADO':
    default:
      return { category: 'decisoes', type: 'status' }
  }
}

export function computeNotificationTimeGroup(dateValue) {
  if (!dateValue) return 'HOJE'
  const date = new Date(dateValue)
  if (Number.isNaN(date.getTime())) return 'HOJE'
  const now = new Date()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const dateStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  const diffDays = Math.round((todayStart - dateStart) / 86400000)
  if (diffDays <= 0) return 'HOJE'
  if (diffDays === 1) return 'ONTEM'
  return 'ESTA SEMANA'
}

export function formatSprintDateRange(startValue, endValue) {
  if (!startValue || !endValue) return 'Sem datas definidas'
  const start = new Date(startValue)
  const end = new Date(endValue)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 'Sem datas definidas'
  const sameMonth = start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()
  if (sameMonth) {
    const monthYear = end.toLocaleDateString('pt-PT', { month: 'short', year: 'numeric' })
    return `${start.getDate()}–${end.getDate()} ${monthYear}`
  }
  const startStr = start.toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' })
  const endStr = end.toLocaleDateString('pt-PT', { day: '2-digit', month: 'short', year: 'numeric' })
  return `${startStr} – ${endStr}`
}
