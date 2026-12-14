import { sanitizeText } from "../../security/sanitize.js";
import {
  MANAGER_ROLES,
  comentarioSchema,
  httpError,
  listAll,
  parseBody,
  pedidoSchema,
  pedidoUpdateSchema,
  updatePedidoWithAudit,
} from "./schemas.js";

const MIN_SIMILARITY_QUERY_LENGTH = 3;

function normalizeForSearch(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function buildTrigrams(value) {
  const grams = new Set();
  if (value.length < 3) return grams;
  for (let i = 0; i <= value.length - 3; i += 1) {
    grams.add(value.slice(i, i + 3));
  }
  return grams;
}

function trigramDice(a, b) {
  if (!a.size || !b.size) return 0;
  let intersection = 0;
  for (const gram of a) {
    if (b.has(gram)) intersection += 1;
  }
  return (2 * intersection) / (a.size + b.size);
}

function scorePedidoSimilarity(queryNorm, pedido) {
  const titleNorm = normalizeForSearch(pedido.titulo);
  const fullNorm = normalizeForSearch(`${pedido.titulo ?? ""} ${pedido.descricao ?? ""}`);
  if (!fullNorm) return { similarity: 0, isSubstring: false };

  const isSubstring = fullNorm.includes(queryNorm);
  const qTrigrams = buildTrigrams(queryNorm);
  const tTrigrams = buildTrigrams(titleNorm);
  const fTrigrams = buildTrigrams(fullNorm);

  const diceTitle = trigramDice(qTrigrams, tTrigrams);
  const diceFull = trigramDice(qTrigrams, fTrigrams);
  let matches = 0;
  for (const gram of qTrigrams) {
    if (fTrigrams.has(gram)) matches += 1;
  }
  const trigramCoverage = qTrigrams.size ? matches / qTrigrams.size : 0;

  const qTokens = queryNorm.split(" ").filter((t) => t.length >= 2);
  const fTokens = fullNorm.split(" ").filter((t) => t.length >= 2);
  const matchedTokens = qTokens.filter((qt) =>
    fTokens.some((ft) => ft === qt || ft.startsWith(qt) || qt.startsWith(ft)),
  ).length;
  const tokenScore = qTokens.length ? matchedTokens / qTokens.length : 0;

  const combined = Math.min(
    1,
    Math.max(
      diceTitle,
      diceFull,
      0.55 * trigramCoverage + 0.45 * tokenScore,
      isSubstring ? 0.5 : 0,
    ),
  );
  return { similarity: combined, isSubstring };
}

function canAuthorEditSubmittedPedido(pedido, isAuthor) {
  return isAuthor && (pedido.estado ?? "SUBMETIDO") === "SUBMETIDO";
}

export function pedidosService(repo, aiAdapter) {
  return {
    createPedido: (body, userId) =>
      repo.create("Pedido", { ...parseBody(pedidoSchema, body), idAutor: userId }),

    pesquisarPedidosSemelhantes: async (rawQuery = "") => {
      const query = sanitizeText(String(rawQuery ?? "")).trim();
      if (query.length < MIN_SIMILARITY_QUERY_LENGTH) return { matches: [], query };

      const queryNorm = normalizeForSearch(query);
      if (queryNorm.length < MIN_SIMILARITY_QUERY_LENGTH) return { matches: [], query };

      const pedidos = await listAll(repo, "Pedido");
      const matches = pedidos
        .map((pedido) => {
          const { similarity, isSubstring } = scorePedidoSimilarity(queryNorm, pedido);
          return { pedido, similarity, isSubstring };
        })
        .filter(({ similarity, isSubstring }) => similarity > 0.15 || isSubstring)
        .toSorted((a, b) => b.similarity - a.similarity)
        .slice(0, 10)
        .map(({ pedido, similarity }) =>
          Object.assign({}, pedido, { similarity: Number(similarity.toFixed(3)) }),
        );

      return { matches, query };
    },

    updatePedido: async (pedidoId, body, user) => {
      const pedido = await repo.findById("Pedido", pedidoId);
      if (!pedido) throw httpError(404, "Pedido não encontrado");

      const input = parseBody(pedidoUpdateSchema, body);
      const isManager = MANAGER_ROLES.has(user?.papel);
      const isAuthor = pedido.idAutor === user?.sub;

      const touchesTriage =
        input.estado !== undefined ||
        input.esforcoEstimado !== undefined ||
        input.impactoNegocio !== undefined;
      if (touchesTriage && !isManager) {
        throw httpError(403, "Permissão insuficiente para alterar estado ou estimativas do pedido");
      }

      const touchesContent =
        input.titulo !== undefined ||
        input.descricao !== undefined ||
        input.categoria !== undefined ||
        input.tags !== undefined;
      if (touchesContent && !isManager) {
        if (!canAuthorEditSubmittedPedido(pedido, isAuthor)) {
          throw httpError(403, "Apenas o autor pode editar este pedido enquanto estiver SUBMETIDO");
        }
      }

      return updatePedidoWithAudit(repo, { pedido, data: input, actorId: user?.sub });
    },

    deletePedido: async (pedidoId, user) => {
      const pedido = await repo.findById("Pedido", pedidoId);
      if (!pedido) throw httpError(404, "Pedido não encontrado");

      if (pedido.idAutor !== user?.sub && user?.papel !== "P05") {
        throw httpError(403, "Apenas o autor ou o administrador pode eliminar este pedido");
      }

      const currentState = pedido.estado ?? "SUBMETIDO";
      if (currentState !== "SUBMETIDO") {
        throw httpError(409, "Não é possível eliminar um pedido após aprovação ou análise");
      }

      await repo.delete("Pedido", pedidoId);
      await repo.create("Log", {
        acao: "ELIMINACAO_PEDIDO",
        recurso: "Pedido",
        idUtilizador: user.sub,
        detalhes: { idPedido: pedidoId },
      });
    },

    createComment: async (pedidoId, body, userId) => {
      const pedido = await repo.findById("Pedido", pedidoId);
      if (!pedido) throw httpError(404, "Pedido não encontrado");

      const input = parseBody(comentarioSchema, body);
      const comment = await repo.create("Comentario", {
        conteudo: input.conteudo,
        idPedido: pedidoId,
        idUtilizador: userId,
      });

      if (pedido.idAutor && pedido.idAutor !== userId) {
        await repo.create("Notificacao", {
          tipo: "NOVO_COMENTARIO",
          idUtilizador: pedido.idAutor,
          idPedido: pedidoId,
          mensagem: `Novo comentário no pedido "${pedido.titulo}".`,
        });
      }
      return comment;
    },

    suggestPedidoPrioritization: async (pedidoId, userId) => {
      const pedido = await repo.findById("Pedido", pedidoId);
      if (!pedido) throw httpError(404, "Pedido não encontrado");

      const suggestion = await aiAdapter.suggestPrioritization({
        titulo: pedido.titulo,
        descricao: pedido.descricao,
        categoria: pedido.categoria,
        impactEstimate: pedido.impactoNegocio,
      });

      await repo.create("Log", {
        acao: "CONSULTA_IA_PRIORIZACAO",
        recurso: "Pedido",
        idUtilizador: userId,
        detalhes: {
          idPedido: pedidoId,
          available: suggestion.available,
          fallback: suggestion.fallback,
        },
      });

      return { idPedido: pedidoId, ...suggestion };
    },

    vote: async (pedidoId, userId) => {
      if (!(await repo.findById("Pedido", pedidoId))) throw httpError(404, "Pedido não encontrado");
      const existing = await repo.findVote(pedidoId, userId);
      if (existing) {
        await repo.removeVote(existing.idVoto);
        return { voted: false };
      }
      await repo.create("Voto", { idPedido: pedidoId, idUtilizador: userId });
      return { voted: true };
    },
  };
}
