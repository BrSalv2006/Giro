import {
  dependencySchema,
  httpError,
  listAll,
  parseBody,
  releaseSchema,
  userUpdateSchema,
} from "./schemas.js";

export function planningService(repo) {
  return {
    createRelease: async (body) => repo.create("RoadmapRelease", parseBody(releaseSchema, body)),

    createDependency: async (body) => {
      const input = parseBody(dependencySchema, body);
      if (
        !(await repo.findById("UserStory", input.idTarefaOrigem)) ||
        !(await repo.findById("UserStory", input.idTarefaDestino))
      ) {
        throw httpError(404, "User story não encontrada");
      }
      const existing = await listAll(repo, "Dependencia");
      const graph = new Map();
      for (const edge of existing) {
        graph.set(edge.idTarefaOrigem, [
          ...(graph.get(edge.idTarefaOrigem) ?? []),
          edge.idTarefaDestino,
        ]);
      }
      const visit = (node, seen = new Set()) => {
        if (node === input.idTarefaOrigem) return true;
        if (seen.has(node)) return false;
        seen.add(node);
        return (graph.get(node) ?? []).some((next) => visit(next, seen));
      };
      if (visit(input.idTarefaDestino)) throw httpError(409, "Dependência circular não permitida");
      if (
        existing.some(
          (edge) =>
            edge.idTarefaOrigem === input.idTarefaOrigem &&
            edge.idTarefaDestino === input.idTarefaDestino,
        )
      ) {
        throw httpError(409, "Dependência já existe");
      }
      return repo.create("Dependencia", input);
    },

    updateUser: async (targetId, body, actor) => {
      if (actor?.papel !== "P05") {
        throw httpError(403, "Permissão insuficiente");
      }
      const existing = await repo.findById("Utilizador", targetId);
      if (!existing) throw httpError(404, "Utilizador não encontrado");

      const input = parseBody(userUpdateSchema, body);
      const updated = await repo.update("Utilizador", targetId, input);
      const detalhes = {
        targetId,
        ...(input.papel !== undefined ? { papel: input.papel } : {}),
        ...(input.ativo !== undefined ? { ativo: input.ativo } : {}),
      };

      await repo.create("Log", {
        acao: input.papel ? "ALTERACAO_PERFIL" : "ALTERACAO_ESTADO_CONTA",
        recurso: "Utilizador",
        idUtilizador: actor.sub,
        detalhes,
      });

      return updated;
    },
  };
}
