import {
  httpError,
  listAll,
  parseBody,
  resolveActorId,
  sprintSchema,
  sprintUpdateSchema,
} from "./schemas.js";

export function sprintsService(repo) {
  return {
    createSprint: async (body, actor) => {
      const input = parseBody(sprintSchema, body);
      const sprints = await listAll(repo, "Sprint");
      if (sprints.some((s) => Number(s.numeroSprint) === Number(input.numeroSprint))) {
        throw httpError(409, `Já existe um Sprint com o número ${input.numeroSprint}`);
      }
      if (input.estado === "ATIVO" && sprints.some((s) => s.estado === "ATIVO")) {
        throw httpError(
          409,
          "Já existe um Sprint ativo. Conclua o Sprint atual antes de ativar outro.",
        );
      }

      const created = await repo.create("Sprint", input);
      const actorId = resolveActorId(actor, null);
      if (actorId) {
        await repo.create("Log", {
          acao: "SPRINT_CRIADO",
          recurso: "Sprint",
          idUtilizador: actorId,
          detalhes: {
            idSprint: created.idSprint,
            numeroSprint: created.numeroSprint,
            estado: created.estado,
          },
        });
      }
      return created;
    },

    updateSprint: async (sprintId, body, actor) => {
      const sprint = await repo.findById("Sprint", sprintId);
      if (!sprint) throw httpError(404, "Sprint não encontrado");

      const input = parseBody(sprintUpdateSchema, body);
      const { incompletePolicy = "BACKLOG", targetSprintId = null, ...sprintPatch } = input;

      const sprints = await listAll(repo, "Sprint");
      if (
        sprintPatch.numeroSprint !== undefined &&
        sprints.some(
          (s) =>
            s.idSprint !== sprintId && Number(s.numeroSprint) === Number(sprintPatch.numeroSprint),
        )
      ) {
        throw httpError(409, `Já existe outro Sprint com o número ${sprintPatch.numeroSprint}`);
      }

      const effectiveStart = new Date(sprintPatch.dataInicio ?? sprint.dataInicio);
      const effectiveEnd = new Date(sprintPatch.dataFim ?? sprint.dataFim);
      if (
        Number.isNaN(effectiveStart.getTime()) ||
        Number.isNaN(effectiveEnd.getTime()) ||
        effectiveEnd <= effectiveStart
      ) {
        throw httpError(400, "A data de fim do Sprint deve ser posterior à data de início");
      }

      if (
        sprintPatch.estado === "ATIVO" &&
        sprint.estado !== "ATIVO" &&
        sprints.some((s) => s.idSprint !== sprintId && s.estado === "ATIVO")
      ) {
        throw httpError(409, "Já existe outro Sprint ativo. Conclua-o primeiro.");
      }

      const closingSprint =
        ["CONCLUIDO", "CANCELADO"].includes(sprintPatch.estado) &&
        !["CONCLUIDO", "CANCELADO"].includes(sprint.estado);

      if (closingSprint && incompletePolicy === "NEXT_SPRINT") {
        if (!targetSprintId || targetSprintId === sprintId) {
          throw httpError(
            400,
            "Selecione um Sprint de destino válido para transferir histórias pendentes",
          );
        }
        const targetSprint = await repo.findById("Sprint", targetSprintId);
        if (!targetSprint || ["CONCLUIDO", "CANCELADO"].includes(targetSprint.estado)) {
          throw httpError(409, "O Sprint de destino não existe ou já foi encerrado");
        }
      }

      const updated = await repo.update("Sprint", sprintId, sprintPatch);

      if (closingSprint) {
        const stories = (await listAll(repo, "UserStory")).filter((s) => s.idSprint === sprintId);
        const incompleteStories = stories.filter((s) => s.estadoTecnico !== "CONCLUIDO");
        await Promise.all(
          incompleteStories.map((story) =>
            repo.update("UserStory", story.idTarefa, {
              idSprint: incompletePolicy === "NEXT_SPRINT" ? targetSprintId : null,
              estadoTecnico: incompletePolicy === "NEXT_SPRINT" ? "TODO" : "BACKLOG",
            }),
          ),
        );
      }

      const actorId = resolveActorId(actor, null);
      if (actorId) {
        await repo.create("Log", {
          acao: sprintPatch.estado === "CONCLUIDO" ? "SPRINT_CONCLUIDO" : "SPRINT_ATUALIZADO",
          recurso: "Sprint",
          idUtilizador: actorId,
          detalhes: {
            idSprint: sprintId,
            numeroSprint: updated.numeroSprint ?? sprint.numeroSprint,
            estado: updated.estado ?? sprint.estado,
            ...(closingSprint ? { incompletePolicy, targetSprintId } : {}),
          },
        });
      }

      return updated;
    },

    deleteSprint: async (sprintId, actor) => {
      const sprint = await repo.findById("Sprint", sprintId);
      if (!sprint) throw httpError(404, "Sprint não encontrado");

      const stories = (await listAll(repo, "UserStory")).filter((s) => s.idSprint === sprintId);
      await Promise.all(
        stories.map((story) =>
          repo.update("UserStory", story.idTarefa, {
            idSprint: null,
            ...(story.estadoTecnico === "CONCLUIDO" ? {} : { estadoTecnico: "BACKLOG" }),
          }),
        ),
      );

      await repo.delete("Sprint", sprintId);

      const actorId = resolveActorId(actor, null);
      if (actorId) {
        await repo.create("Log", {
          acao: "SPRINT_ELIMINADO",
          recurso: "Sprint",
          idUtilizador: actorId,
          detalhes: {
            idSprint: sprintId,
            numeroSprint: sprint.numeroSprint,
          },
        });
      }
    },
  };
}
