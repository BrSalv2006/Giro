/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useCallback, useMemo, useEffect } from "react";
import { useAuth } from "./AuthContext.jsx";
import { ROLES, getRoleCode, getRoleLabel } from "./authConstants.js";
import { apiRequest } from "../services/api.js";
import {
  SESSION_MESSAGES_KEY,
  WORKSPACE_CONFIG_KEY,
  loadWorkspaceConfig,
  BACKEND_PEDIDO_STATUS,
  STORY_STATUS,
  BACKEND_STORY_STATUS,
  WORKSPACE_CHANNELS,
  loadInitialMessages,
  CATEGORY_CODE_REF,
} from "../data/constants.js";
import {
  normalizeSprintRecord,
  normalizeUserRecord,
  normalizeCommentRecord,
  normalizePedidoRecord,
  normalizeLogRecord,
  deriveStoryPriority,
  deriveStoryEpic,
  mapNotificationCategoryAndType,
  computeNotificationTimeGroup,
  formatSprintDateRange,
} from "../data/normalizers.js";

const DataContext = createContext(null);

export function DataProvider({ children }) {
  const { currentUser, isAuthenticated } = useAuth();

  const [pedidos, setPedidos] = useState([]);
  const [stories, setStories] = useState([]);
  const [sprints, setSprints] = useState([]);
  const [roadmap, setRoadmap] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [traceability, setTraceability] = useState([]);
  const [workspaceConfig, setWorkspaceConfig] = useState(loadWorkspaceConfig);
  const [channels] = useState(WORKSPACE_CHANNELS);
  const [messages, setMessages] = useState(loadInitialMessages);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const updateWorkspaceConfig = useCallback((patch) => {
    setWorkspaceConfig((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(WORKSPACE_CONFIG_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const currentUserRole = currentUser?.role;

  const reload = useCallback(async () => {
    if (!isAuthenticated) {
      setPedidos([]);
      setStories([]);
      setSprints([]);
      setRoadmap([]);
      setNotifications([]);
      setUsers([]);
      setLogs([]);
      setError("");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const canReadInternal = currentUserRole !== ROLES.CLIENT;
      const results = await Promise.allSettled([
        apiRequest("/pedidos"),
        apiRequest("/user-stories"),
        apiRequest("/sprints"),
        apiRequest("/roadmap"),
        apiRequest("/notifications"),
        apiRequest("/users"),
        canReadInternal ? apiRequest("/analytics") : Promise.resolve([]),
      ]);
      const valueAt = (index) =>
        results[index]?.status === "fulfilled" && Array.isArray(results[index].value)
          ? results[index].value
          : [];
      const apiPedidos = valueAt(0);
      const apiStories = valueAt(1);
      const apiSprints = valueAt(2);
      const apiRoadmap = valueAt(3);
      const apiNotifications = valueAt(4);
      const apiUsers = valueAt(5);
      const apiLogs = valueAt(6);

      const normalizedUsers = apiUsers.map(normalizeUserRecord);
      const normalizedSprints = apiSprints
        .map(normalizeSprintRecord)
        .toSorted((a, b) => a.numeroSprint - b.numeroSprint);

      setPedidos(apiPedidos.map(normalizePedidoRecord));
      setStories(
        apiStories.map((story) => ({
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
        })),
      );
      setSprints(normalizedSprints);
      setRoadmap(apiRoadmap);
      setNotifications(
        apiNotifications.map((notification) => {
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
        }),
      );
      setUsers(normalizedUsers);
      setLogs(
        canReadInternal ? apiLogs.map((entry) => normalizeLogRecord(entry, normalizedUsers)) : [],
      );
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, [currentUserRole, isAuthenticated]);

  useEffect(() => {
    queueMicrotask(() => reload());
  }, [reload]);

  const findSimilarPedidos = useCallback(async (query) => {
    const q = String(query || "").trim();
    if (q.length < 3) return [];
    const res = await apiRequest(`/pedidos/semelhantes?q=${encodeURIComponent(q)}`);
    const list = Array.isArray(res?.matches) ? res.matches : [];
    return list.map((item) =>
      Object.assign({}, normalizePedidoRecord(item), { similarity: item.similarity ?? null }),
    );
  }, []);

  const toggleVote = useCallback(
    async (pedidoId) => {
      const result = await apiRequest(`/pedidos/${pedidoId}/votos`, { method: "POST" });
      await reload();
      return result;
    },
    [reload],
  );

  const addPedido = useCallback(
    async (data) => {
      const pedido = await apiRequest("/pedidos", {
        method: "POST",
        body: JSON.stringify({
          titulo: data.title,
          descricao: data.description,
          categoria: data.category,
          tags: data.tags,
        }),
      });
      await reload();
      return pedido;
    },
    [reload],
  );

  const updatePedidoStatus = useCallback(
    async (pedidoId, status) => {
      const backendEstado = BACKEND_PEDIDO_STATUS[status] || "SUBMETIDO";
      await apiRequest(`/pedidos/${pedidoId}`, {
        method: "PATCH",
        body: JSON.stringify({ estado: backendEstado }),
      });
      await reload();
    },
    [reload],
  );

  const deletePedido = useCallback(
    async (pedidoId) => {
      await apiRequest(`/pedidos/${pedidoId}`, { method: "DELETE" });
      await reload();
    },
    [reload],
  );

  const addComment = useCallback(
    async (pedidoId, content) => {
      const trimmed = String(content || "").trim();
      if (!trimmed) {
        throw new Error("O comentário não pode estar vazio.");
      }
      const created = await apiRequest(`/pedidos/${pedidoId}/comentarios`, {
        method: "POST",
        body: JSON.stringify({ conteudo: trimmed }),
      });
      await reload();
      return normalizeCommentRecord(created);
    },
    [reload],
  );

  const requestAiPrioritization = useCallback(async (pedidoId) => {
    try {
      const result = await apiRequest(`/pedidos/${pedidoId}/ia-priorizacao`, {
        method: "POST",
      });
      const impact = result?.impactoSugerido ?? null;
      const effort = result?.esforcoSugerido ?? null;
      const recommendation = result?.justificacao || "";
      const confidence = result?.available
        ? "Sugestão Gemini AI (PII sanitizado)"
        : "Fallback heurístico do servidor (PII sanitizado)";
      const quadrant =
        impact != null && effort != null
          ? impact >= 7 && effort <= 5
            ? "Quick Wins"
            : impact >= 7
              ? "Projetos Estratégicos"
              : effort <= 5
                ? "Ganhos Rápidos"
                : "Avaliar"
          : "Avaliar";

      if (impact != null && effort != null) {
        setPedidos((prev) =>
          prev.map((pedido) =>
            pedido.id === pedidoId
              ? {
                  ...pedido,
                  impact,
                  effort,
                  aiRecommendation: recommendation,
                  aiConfidence: confidence,
                }
              : pedido,
          ),
        );
      }

      return {
        available: Boolean(result?.available),
        fallback: Boolean(result?.fallback),
        piiSanitized: true,
        impact,
        effort,
        recommendation,
        confidence,
        quadrant,
        ...(result?.available
          ? {}
          : {
              message:
                "Serviço de IA indisponível no momento. Sugestão heurística do servidor aplicada.",
            }),
      };
    } catch (aiError) {
      return {
        available: false,
        fallback: true,
        message:
          aiError?.message ||
          "Serviço de IA temporariamente indisponível. Contingência manual ativa.",
      };
    }
  }, []);

  const updateUserRoleOrStatus = useCallback(
    async (userId, payload) => {
      const body = {};
      if (payload.papel !== undefined || payload.role !== undefined) {
        body.papel = getRoleCode(payload.papel ?? payload.role);
      }
      if (payload.ativo !== undefined || payload.active !== undefined) {
        body.ativo = Boolean(payload.ativo ?? payload.active);
      }
      const updated = await apiRequest(`/users/${userId}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      await reload();
      return normalizeUserRecord(updated);
    },
    [reload],
  );

  const activeSprint = useMemo(() => {
    return (
      sprints.find((s) => s.estado === "ATIVO") ||
      sprints.find((s) => s.estado === "PLANEADO") ||
      null
    );
  }, [sprints]);

  const activeSprintLabel = activeSprint?.numeroSprint
    ? `Sprint ${activeSprint.numeroSprint}`
    : "Sem sprint ativo";
  const activeSprintCode = activeSprint?.numeroSprint
    ? `sprint-${activeSprint.numeroSprint}`
    : null;
  const activeSprintDateRange = useMemo(
    () =>
      activeSprint
        ? formatSprintDateRange(activeSprint.dataInicio, activeSprint.dataFim)
        : "Sem datas definidas",
    [activeSprint],
  );

  const createSprint = useCallback(
    async (data) => {
      const payload = {
        numeroSprint: Number(data.numeroSprint),
        dataInicio: data.dataInicio,
        dataFim: data.dataFim,
        ...(data.capacidadeMaxima ? { capacidadeMaxima: Number(data.capacidadeMaxima) } : {}),
        estado: data.estado || "PLANEADO",
      };
      const created = await apiRequest("/sprints", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      await reload();
      return normalizeSprintRecord(created);
    },
    [reload],
  );

  const updateSprint = useCallback(
    async (sprintId, updates) => {
      const payload = {
        ...(updates.numeroSprint !== undefined
          ? { numeroSprint: Number(updates.numeroSprint) }
          : {}),
        ...(updates.dataInicio !== undefined ? { dataInicio: updates.dataInicio } : {}),
        ...(updates.dataFim !== undefined ? { dataFim: updates.dataFim } : {}),
        ...(updates.capacidadeMaxima !== undefined
          ? { capacidadeMaxima: updates.capacidadeMaxima ? Number(updates.capacidadeMaxima) : null }
          : {}),
        ...(updates.estado !== undefined ? { estado: updates.estado } : {}),
        ...(updates.incompletePolicy !== undefined
          ? { incompletePolicy: updates.incompletePolicy }
          : {}),
        ...(updates.targetSprintId !== undefined ? { targetSprintId: updates.targetSprintId } : {}),
      };
      const updated = await apiRequest(`/sprints/${sprintId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      await reload();
      return normalizeSprintRecord(updated);
    },
    [reload],
  );

  const activateSprint = useCallback(
    async (sprintId) => {
      return updateSprint(sprintId, { estado: "ATIVO" });
    },
    [updateSprint],
  );

  const completeSprint = useCallback(
    async (sprintId, options = {}) => {
      return updateSprint(sprintId, {
        estado: "CONCLUIDO",
        incompletePolicy: options.incompletePolicy || "BACKLOG",
        targetSprintId: options.targetSprintId || null,
      });
    },
    [updateSprint],
  );

  const deleteSprint = useCallback(
    async (sprintId) => {
      await apiRequest(`/sprints/${sprintId}`, { method: "DELETE" });
      await reload();
    },
    [reload],
  );

  const addStory = useCallback(
    async (data) => {
      if (!data.linkedPedidoId) throw new Error("Associe a User Story a um pedido aprovado.");
      const matchedSprint = sprints.find(
        (sp) =>
          `Sprint ${sp.numeroSprint}` === data.target ||
          `sprint-${sp.numeroSprint}` === data.sprint ||
          sp.idSprint === data.sprint,
      );
      const result = await apiRequest("/user-stories", {
        method: "POST",
        body: JSON.stringify({
          codigoUs: data.code || `US${String(Date.now()).slice(-4)}`,
          titulo: data.title,
          descricao: data.description,
          criteriosAceitacao: Array.isArray(data.acceptanceCriteria)
            ? data.acceptanceCriteria.join("\n")
            : data.acceptanceCriteria || "Critérios de aceitação validados pelo Product Owner.",
          storyPoints: data.points || undefined,
          idPedido: data.linkedPedidoId,
          idSprint: matchedSprint?.idSprint || undefined,
        }),
      });
      await reload();
      return result;
    },
    [reload, sprints],
  );

  const moveStory = useCallback(
    async (storyId, status) => {
      const story = stories.find((item) => item.id === storyId);
      if (!story?.backendId) throw new Error("User Story não encontrada");
      const backendEstado = BACKEND_STORY_STATUS[status] || "TODO";
      await apiRequest(`/user-stories/${story.backendId}`, {
        method: "PATCH",
        body: JSON.stringify({ estadoTecnico: backendEstado }),
      });
      await reload();
    },
    [reload, stories],
  );

  const updateStory = useCallback(
    async (storyId, data) => {
      const story = stories.find((item) => item.id === storyId);
      if (!story?.backendId) throw new Error("User Story não encontrada");
      const payload = { ...data };
      if ("idSprint" in payload || "target" in payload || "sprint" in payload) {
        if ("idSprint" in payload) {
          delete payload.target;
          delete payload.sprint;
        } else {
          const matchedSprint = sprints.find(
            (sp) =>
              `Sprint ${sp.numeroSprint}` === payload.target ||
              `sprint-${sp.numeroSprint}` === payload.sprint ||
              sp.idSprint === payload.sprint,
          );
          payload.idSprint = matchedSprint ? matchedSprint.idSprint : null;
          delete payload.target;
          delete payload.sprint;
        }
      }
      await apiRequest(`/user-stories/${story.backendId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      await reload();
    },
    [reload, sprints, stories],
  );

  const addMessage = useCallback(
    (channelId, content) => {
      const trimmed = String(content || "").trim();
      if (!trimmed) {
        throw new Error("Escreva uma mensagem antes de enviar.");
      }
      const targetChannel = channelId || "geral";
      const roleKey = currentUser?.role || ROLES.PRODUCT_OWNER;
      const created = {
        id: `msg-${Date.now()}`,
        channelId: targetChannel,
        author: {
          name: currentUser?.name || "Utilizador",
          initials: currentUser?.initials || "US",
          role: roleKey,
          roleLabel: getRoleLabel(roleKey),
        },
        content: trimmed,
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => {
        const next = {
          ...prev,
          [targetChannel]: [...(prev[targetChannel] || []), created],
        };
        try {
          sessionStorage.setItem(SESSION_MESSAGES_KEY, JSON.stringify(next));
        } catch {
          // ignore storage errors
        }
        return next;
      });

      return created;
    },
    [currentUser],
  );

  const markNotificationAsRead = useCallback(
    async (notificationId) => {
      await apiRequest(`/notifications/${notificationId}`, {
        method: "PATCH",
        body: JSON.stringify({ lida: true }),
      });
      await reload();
    },
    [reload],
  );

  const markAllNotificationsAsRead = useCallback(async () => {
    await Promise.all(
      notifications
        .filter((item) => !item.read)
        .map((item) =>
          apiRequest(`/notifications/${item.id}`, {
            method: "PATCH",
            body: JSON.stringify({ lida: true }),
          }),
        ),
    );
    await reload();
  }, [notifications, reload]);

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((item) => !item.read).length,
    [notifications],
  );

  const sprintStories = useMemo(() => stories.filter((story) => story.sprint), [stories]);
  const backlogStories = useMemo(() => stories.filter((story) => !story.sprint), [stories]);

  const visibleLogs = useMemo(() => {
    if (currentUser?.role === ROLES.CLIENT) return [];
    return logs;
  }, [currentUser?.role, logs]);

  const derivedTraceability = useMemo(() => {
    if (!pedidos.length) return [];
    return pedidos.map((pedido) => {
      const linkedStories = stories.filter(
        (story) => story.linkedPedidoId === pedido.id || story.id === pedido.linkedStoryId,
      );
      const firstStory = linkedStories[0] || null;
      const tests = linkedStories.flatMap((story) =>
        (story.acceptanceCriteria || []).map((_, idx) => ({
          id: `TC-${story.id}-${idx + 1}`,
          status: story.status === "done" ? "pass" : "pending",
        })),
      );
      const status =
        linkedStories.length === 0
          ? "untracked"
          : linkedStories.every((story) => story.status === "done")
            ? "tracked"
            : "partially_tracked";

      return {
        id: pedido.id,
        code: firstStory?.id || "SEM_USER_STORY",
        title: pedido.title,
        description: pedido.description,
        category: pedido.category,
        originPedido: pedido.id,
        status,
        stories: linkedStories.map((story) => ({ id: story.id, title: story.title })),
        tests,
        gitBranch: firstStory ? `feature/${firstStory.id.toLowerCase()}` : "—",
        commit: firstStory?.status === "done" ? "verified" : "—",
        criteria:
          linkedStories.flatMap((story) => story.acceptanceCriteria || []).join(" · ") ||
          "Ainda sem critérios de aceitação associados.",
        codeRefs: linkedStories.length
          ? [
              ...linkedStories.map(
                (story) =>
                  `${CATEGORY_CODE_REF[pedido.category] || "src/client/pages/planeamento/SprintKanbanPage.jsx"} (${story.id})`,
              ),
              ...(linkedStories.some((s) => s.status === "done")
                ? ["src/server/services/domain.service.js"]
                : []),
            ]
          : [],
        coveragePercentage: status === "tracked" ? 100 : status === "partially_tracked" ? 60 : 0,
        notes: firstStory
          ? "Ligação persistida entre pedido e User Story."
          : "Pedido ainda sem User Story associada.",
      };
    });
  }, [pedidos, stories]);

  const effectiveTraceability = traceability.length ? traceability : derivedTraceability;

  const sprintActions = useMemo(
    () => ({
      createSprint,
      updateSprint,
      activateSprint,
      completeSprint,
      deleteSprint,
      addStory,
      moveStory,
      updateStory,
    }),
    [
      createSprint,
      updateSprint,
      activateSprint,
      completeSprint,
      deleteSprint,
      addStory,
      moveStory,
      updateStory,
    ],
  );

  const pedidoAndNotificationActions = useMemo(
    () => ({
      reload,
      findSimilarPedidos,
      toggleVote,
      addPedido,
      updatePedidoStatus,
      deletePedido,
      addComment,
      requestAiPrioritization,
      updateUserRoleOrStatus,
      addMessage,
      markNotificationAsRead,
      markAllNotificationsAsRead,
      updateWorkspaceConfig,
      setTraceability,
    }),
    [
      reload,
      findSimilarPedidos,
      toggleVote,
      addPedido,
      updatePedidoStatus,
      deletePedido,
      addComment,
      requestAiPrioritization,
      updateUserRoleOrStatus,
      addMessage,
      markNotificationAsRead,
      markAllNotificationsAsRead,
      updateWorkspaceConfig,
    ],
  );

  const value = useMemo(
    () => ({
      pedidos,
      stories,
      sprints,
      activeSprint,
      activeSprintLabel,
      activeSprintCode,
      activeSprintDateRange,
      roadmap,
      users,
      logs: visibleLogs,
      traceability: effectiveTraceability,
      workspaceConfig,
      channels,
      messages,
      notifications,
      loading,
      error,
      sprintStories,
      backlogStories,
      unreadNotificationsCount,
      ...sprintActions,
      ...pedidoAndNotificationActions,
    }),
    [
      pedidos,
      stories,
      sprints,
      activeSprint,
      activeSprintLabel,
      activeSprintCode,
      activeSprintDateRange,
      roadmap,
      users,
      visibleLogs,
      effectiveTraceability,
      workspaceConfig,
      channels,
      messages,
      notifications,
      loading,
      error,
      sprintStories,
      backlogStories,
      unreadNotificationsCount,
      sprintActions,
      pedidoAndNotificationActions,
    ],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const context = useContext(DataContext);
  if (!context) throw new Error("useData deve ser utilizado dentro de um <DataProvider>");
  return context;
}

export default DataContext;
