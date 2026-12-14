import { z } from "zod";
import { sanitizeBody } from "../../security/sanitize.js";

const text = z.string().trim().min(1).max(5000);
const estadoPedidoEnum = z.enum([
  "SUBMETIDO",
  "EM_ANALISE",
  "APROVADO",
  "PLANEADO",
  "EM_DESENVOLVIMENTO",
  "CONCLUIDO",
  "REJEITADO",
]);
const estadoTecnicoEnum = z.enum([
  "BACKLOG",
  "TODO",
  "EM_PROGRESSO",
  "EM_REVISAO",
  "CONCLUIDO",
  "BLOQUEADO",
]);
const papelEnum = z.enum(["P01", "P02", "P03", "P04", "P05"]);
const estadoSprintEnum = z.enum(["PLANEADO", "ATIVO", "CONCLUIDO", "CANCELADO"]);

export const pedidoSchema = z.object({
  titulo: text.max(200),
  descricao: text,
  categoria: text.max(100),
  tags: z.array(z.string().trim().max(50)).default([]),
  esforcoEstimado: z.number().int().positive().optional(),
  impactoNegocio: z.number().int().min(0).max(10).optional(),
});

export const pedidoUpdateSchema = z
  .object({
    titulo: text.max(200).optional(),
    descricao: text.optional(),
    categoria: text.max(100).optional(),
    tags: z.array(z.string().trim().max(50)).optional(),
    estado: estadoPedidoEnum.optional(),
    esforcoEstimado: z.number().int().positive().nullable().optional(),
    impactoNegocio: z.number().int().min(0).max(10).nullable().optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: "Nenhum campo válido fornecido para atualização",
  });

export const comentarioSchema = z.object({
  conteudo: text,
});

export const storySchema = z.object({
  codigoUs: z
    .string()
    .trim()
    .regex(/^US\d+$/),
  titulo: text.max(200),
  descricao: text,
  criteriosAceitacao: text,
  storyPoints: z.number().int().positive().max(100).optional(),
  tempoRegistado: z.number().int().min(0).optional(),
  idPedido: z.string().uuid(),
  idSprint: z.string().uuid().optional(),
  idResponsavel: z.string().uuid().optional(),
  idRelease: z.string().uuid().optional(),
});

export const storyUpdateSchema = z
  .object({
    titulo: text.max(200).optional(),
    descricao: text.optional(),
    criteriosAceitacao: text.optional(),
    estadoTecnico: estadoTecnicoEnum.optional(),
    storyPoints: z.number().int().positive().max(100).nullable().optional(),
    tempoRegistado: z.number().int().min(0).optional(),
    idSprint: z.string().uuid().nullable().optional(),
    idResponsavel: z.string().uuid().nullable().optional(),
    idRelease: z.string().uuid().nullable().optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: "Nenhum campo válido fornecido para atualização",
  });

export const sprintSchema = z
  .object({
    numeroSprint: z.number().int().positive(),
    dataInicio: z.coerce.date(),
    dataFim: z.coerce.date(),
    capacidadeMaxima: z.number().int().positive().nullable().optional(),
    estado: estadoSprintEnum.default("PLANEADO"),
  })
  .superRefine((value, ctx) => {
    if (value.dataFim <= value.dataInicio) {
      ctx.addIssue({
        code: "custom",
        path: ["dataFim"],
        message: "dataFim deve ser posterior a dataInicio",
      });
    }
  });

export const sprintUpdateSchema = z
  .object({
    numeroSprint: z.number().int().positive().optional(),
    dataInicio: z.coerce.date().optional(),
    dataFim: z.coerce.date().optional(),
    capacidadeMaxima: z.number().int().positive().nullable().optional(),
    estado: estadoSprintEnum.optional(),
    incompletePolicy: z.enum(["BACKLOG", "NEXT_SPRINT"]).optional(),
    targetSprintId: z.string().uuid().nullable().optional(),
  })
  .refine(
    (val) =>
      ["numeroSprint", "dataInicio", "dataFim", "capacidadeMaxima", "estado"].some(
        (key) => val[key] !== undefined,
      ),
    { message: "Nenhum campo válido fornecido para atualização do sprint" },
  );

export const releaseSchema = z
  .object({
    tituloRelease: text.max(200),
    descricao: text.max(5000).optional(),
    dataInicio: z.coerce.date(),
    dataFim: z.coerce.date(),
    marcoCritico: z.boolean().default(false),
  })
  .superRefine((value, ctx) => {
    if (value.dataFim <= value.dataInicio) {
      ctx.addIssue({
        code: "custom",
        path: ["dataFim"],
        message: "dataFim deve ser posterior a dataInicio",
      });
    }
  });

export const dependencySchema = z
  .object({
    tipoDependencia: z.enum(["PRECEDE", "BLOQUEIA", "RELACIONADA"]),
    idTarefaOrigem: z.string().uuid(),
    idTarefaDestino: z.string().uuid(),
  })
  .refine((value) => value.idTarefaOrigem !== value.idTarefaDestino, {
    path: ["idTarefaDestino"],
    message: "Uma tarefa não pode depender de si própria",
  });

export const userUpdateSchema = z
  .object({
    papel: papelEnum.optional(),
    ativo: z.boolean().optional(),
  })
  .refine((val) => val.papel !== undefined || val.ativo !== undefined, {
    message: "Deve fornecer papel ou ativo para atualizar o utilizador",
  });

export const MANAGER_ROLES = new Set(["P01", "P02", "P05"]);

export function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

export function validationError(error) {
  error.status = 400;
  return error;
}

export function parseBody(schema, input) {
  try {
    return schema.parse(sanitizeBody(input));
  } catch (error) {
    throw validationError(error);
  }
}

export async function listAll(repo, model) {
  const items = [];
  let skip = 0;
  const take = 50;
  while (true) {
    // oxlint-disable-next-line no-await-in-loop
    const batch = await repo.list(model, { skip, take });
    items.push(...batch);
    if (batch.length < take) break;
    skip += take;
  }
  return items;
}

export function resolveActorId(actor, fallbackId) {
  if (typeof actor === "string" && actor.trim()) return actor;
  if (actor && typeof actor === "object" && typeof actor.sub === "string" && actor.sub.trim())
    return actor.sub;
  return fallbackId;
}

export async function notifyPedidoStateChange(repo, { pedido, previousState, newState, actorId }) {
  const pedidoId = pedido.idPedido;
  const votes = (await listAll(repo, "Voto")).filter((v) => v.idPedido === pedidoId);
  const recipients = new Set([pedido.idAutor, ...votes.map((v) => v.idUtilizador)].filter(Boolean));
  const mensagem = `O estado do pedido "${pedido.titulo}" foi alterado de ${previousState} para ${newState}.`;

  await Promise.all(
    [...recipients].map((idUtilizador) =>
      repo.create("Notificacao", {
        tipo: "ALTERACAO_ESTADO",
        idUtilizador,
        idPedido: pedidoId,
        mensagem,
      }),
    ),
  );

  if (actorId) {
    await repo.create("Log", {
      acao: "ALTERACAO_ESTADO_PEDIDO",
      recurso: "Pedido",
      idUtilizador: actorId,
      detalhes: { idPedido: pedidoId, estadoAnterior: previousState, estadoNovo: newState },
    });
  }
}

export async function updatePedidoWithAudit(repo, { pedido, data, actorId }) {
  const pedidoId = pedido.idPedido;
  const previousState = pedido.estado ?? "SUBMETIDO";
  const effectiveActorId = resolveActorId(actorId, pedido.idAutor);

  await repo.create("HistoricoPedido", {
    tituloAnterior: pedido.titulo,
    descricaoAnterior: pedido.descricao,
    categoriaAnterior: pedido.categoria,
    estadoAnterior: previousState,
    idPedido: pedidoId,
    idEditor: effectiveActorId,
  });

  const updated = await repo.update("Pedido", pedidoId, data);
  if (data.estado !== undefined && data.estado !== previousState) {
    await notifyPedidoStateChange(repo, {
      pedido: { ...pedido, ...updated, idPedido: pedidoId },
      previousState,
      newState: data.estado,
      actorId: effectiveActorId,
    });
  }
  return updated;
}

export async function transitionPedidoState(repo, { pedido, targetState, actorId }) {
  if (!pedido) return null;
  const previousState = pedido.estado ?? "SUBMETIDO";
  if (previousState === targetState) return pedido;
  return updatePedidoWithAudit(repo, {
    pedido,
    data: { estado: targetState },
    actorId,
  });
}
