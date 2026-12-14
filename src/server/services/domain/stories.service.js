import {
  httpError,
  listAll,
  parseBody,
  resolveActorId,
  storySchema,
  storyUpdateSchema,
  transitionPedidoState,
} from "./schemas.js";

async function syncParentPedidoAfterStoryUpdate(repo, { story, input, updatedStory, actorId }) {
  if (!story.idPedido) return;
  const pedido = await repo.findById("Pedido", story.idPedido);
  if (!pedido) return;

  const currentState = pedido.estado ?? "SUBMETIDO";
  const effectiveActorId = resolveActorId(actorId, pedido.idAutor);

  if (updatedStory.estadoTecnico === "CONCLUIDO") {
    const pedidoStories = (await listAll(repo, "UserStory")).filter(
      (s) => s.idPedido === story.idPedido,
    );
    if (pedidoStories.length > 0 && pedidoStories.every((s) => s.estadoTecnico === "CONCLUIDO")) {
      await transitionPedidoState(repo, {
        pedido,
        targetState: "CONCLUIDO",
        actorId: effectiveActorId,
      });
      return;
    }
  }

  if (
    ["EM_PROGRESSO", "EM_REVISAO"].includes(input.estadoTecnico) &&
    ["APROVADO", "PLANEADO"].includes(currentState)
  ) {
    await transitionPedidoState(repo, {
      pedido,
      targetState: "EM_DESENVOLVIMENTO",
      actorId: effectiveActorId,
    });
    return;
  }

  if (input.idSprint && currentState === "APROVADO") {
    await transitionPedidoState(repo, {
      pedido,
      targetState: "PLANEADO",
      actorId: effectiveActorId,
    });
  }
}

export function storiesService(repo) {
  return {
    createStory: async (body, actor) => {
      const input = parseBody(storySchema, body);
      const pedido = await repo.findById("Pedido", input.idPedido);
      if (!pedido) throw httpError(404, "Pedido não encontrado");
      const warnings = [];
      if (input.idSprint) {
        const sprint = await repo.findById("Sprint", input.idSprint);
        if (!sprint) throw httpError(404, "Sprint não encontrado");
        const stories = await listAll(repo, "UserStory");
        const points =
          stories
            .filter((s) => s.idSprint === input.idSprint)
            .reduce((sum, s) => sum + (s.storyPoints ?? 0), 0) + (input.storyPoints ?? 0);
        if (sprint.capacidadeMaxima && points > sprint.capacidadeMaxima)
          warnings.push("A capacidade máxima da sprint será excedida");
      }
      const item = await repo.create("UserStory", input);
      if (input.idSprint && (pedido.estado ?? "SUBMETIDO") === "APROVADO") {
        await transitionPedidoState(repo, {
          pedido,
          targetState: "PLANEADO",
          actorId: resolveActorId(actor, pedido.idAutor),
        });
      }
      return { item, warnings };
    },

    updateStory: async (storyId, body, user) => {
      const story = await repo.findById("UserStory", storyId);
      if (!story) throw httpError(404, "User story não encontrada");

      const input = parseBody(storyUpdateSchema, body);
      if (input.idSprint && !(await repo.findById("Sprint", input.idSprint))) {
        throw httpError(404, "Sprint não encontrado");
      }

      const targetState = input.estadoTecnico ?? story.estadoTecnico;
      if (targetState === "CONCLUIDO") {
        const effectiveEffort = input.tempoRegistado ?? story.tempoRegistado ?? 0;
        if (!(effectiveEffort > 0)) {
          throw httpError(
            400,
            "É obrigatório registar esforço positivo antes de concluir a User Story",
          );
        }
      }

      if (input.estadoTecnico === "CONCLUIDO") {
        const dependencias = await listAll(repo, "Dependencia");
        const blockingDeps = dependencias.filter(
          (dep) =>
            dep.idTarefaDestino === storyId &&
            ["PRECEDE", "BLOQUEIA"].includes(dep.tipoDependencia),
        );
        const origins = await Promise.all(
          blockingDeps.map((dep) => repo.findById("UserStory", dep.idTarefaOrigem)),
        );
        if (origins.some((origin) => origin && origin.estadoTecnico !== "CONCLUIDO")) {
          throw httpError(409, "Existem dependências bloqueadoras ou precedentes por concluir");
        }
      }

      const updated = await repo.update("UserStory", storyId, input);
      await syncParentPedidoAfterStoryUpdate(repo, {
        story,
        input,
        updatedStory: updated,
        actorId: user,
      });

      return updated;
    },
  };
}
