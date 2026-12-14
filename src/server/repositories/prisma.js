import { normalizePagination } from "./pagination.js";

const delegates = {
  Utilizador: "utilizador",
  Pedido: "pedido",
  HistoricoPedido: "historicoPedido",
  Voto: "voto",
  Comentario: "comentario",
  Notificacao: "notificacao",
  Log: "log",
  Sprint: "sprint",
  RoadmapRelease: "roadmapRelease",
  UserStory: "userStory",
  Dependencia: "dependencia",
};
const primaryKeys = {
  Utilizador: "idUtilizador",
  Pedido: "idPedido",
  HistoricoPedido: "idHistorico",
  Voto: "idVoto",
  Comentario: "idComentario",
  Notificacao: "idNotificacao",
  Log: "idLog",
  Sprint: "idSprint",
  RoadmapRelease: "idRelease",
  UserStory: "idTarefa",
  Dependencia: "idDependencia",
};

const withNome = (user) => {
  if (!user) return null;
  const nome =
    [user.firstName, user.lastName].filter(Boolean).join(" ").trim() ||
    user.nome ||
    (user.email ? user.email.split("@")[0] : "Utilizador");
  return { ...user, nome };
};

export class PrismaRepository {
  constructor(prisma) {
    this.prisma = prisma;
  }
  delegate(model) {
    const delegate = this.prisma[delegates[model]];
    if (!delegate) throw new Error(`Unknown Prisma model: ${model}`);
    return delegate;
  }
  async list(model, options = {}) {
    const { skip, take } = normalizePagination(options);
    const include = {
      Pedido: {
        autor: true,
        votos: true,
        comentarios: { include: { utilizador: true } },
        historico: true,
        userStories: true,
      },
      Utilizador: { pedidos: true, notificacoes: true, logs: true },
      UserStory: {
        pedido: true,
        sprint: true,
        responsavel: true,
        release: true,
        dependenciasOrigem: true,
        dependenciasDestino: true,
      },
      Sprint: { userStories: true },
      RoadmapRelease: { userStories: true },
      Notificacao: { utilizador: true, pedido: true },
      Comentario: { utilizador: true, pedido: true },
      HistoricoPedido: { editor: true, pedido: true },
      Dependencia: { tarefaOrigem: true, tarefaDestino: true },
    }[model];
    const orderBy =
      model === "Pedido"
        ? { dataCriacao: "desc" }
        : model === "HistoricoPedido"
          ? { dataAlteracao: "desc" }
          : model === "Notificacao"
            ? { dataCriacao: "desc" }
            : model === "Comentario"
              ? { dataCriacao: "desc" }
              : model === "Log"
                ? { dataHora: "desc" }
                : model === "Sprint"
                  ? { numeroSprint: "asc" }
                  : model === "Utilizador"
                    ? { dataRegisto: "desc" }
                    : undefined;
    const rows = await this.delegate(model).findMany({
      ...(include ? { include } : {}),
      ...(orderBy ? { orderBy } : {}),
      skip,
      take,
    });
    if (model === "Utilizador") return rows.map(withNome);
    if (model === "Pedido") {
      return rows.map((p) =>
        Object.assign({}, p, {
          autor: withNome(p.autor),
          comentarios: (p.comentarios || []).map((c) =>
            Object.assign({}, c, { utilizador: withNome(c.utilizador) }),
          ),
        }),
      );
    }
    if (model === "UserStory")
      return rows.map((s) => ({ ...s, responsavel: withNome(s.responsavel) }));
    if (model === "Notificacao" || model === "Comentario")
      return rows.map((r) => ({ ...r, utilizador: withNome(r.utilizador) }));
    if (model === "HistoricoPedido") return rows.map((h) => ({ ...h, editor: withNome(h.editor) }));
    return rows;
  }
  async findById(model, id) {
    const key = primaryKeys[model];
    if (!key) throw new Error(`Unknown Prisma model: ${model}`);
    const row = await this.delegate(model).findUnique({ where: { [key]: id } });
    return model === "Utilizador" ? withNome(row) : row;
  }
  async findOne() {
    throw new Error("Use typed repository methods for Prisma queries");
  }
  async findUserByEmail(email) {
    const rows = await this.prisma.$queryRaw`
			SELECT u.id_utilizador AS "idUtilizador", u.first_name AS "firstName", u.last_name AS "lastName",
				u.papel, u.ativo, u.data_registo AS "dataRegisto", a.email::text AS email
			FROM public."Utilizador" u
			JOIN auth.users a ON a.id = u.id_utilizador
			WHERE a.email = ${email}
			LIMIT 1
		`;
    return withNome(rows[0] ?? null);
  }
  async findVote(pedidoId, userId) {
    return this.delegate("Voto").findUnique({
      where: { idUtilizador_idPedido: { idUtilizador: userId, idPedido: pedidoId } },
    });
  }
  async create(model, input) {
    const row = await this.delegate(model).create({ data: input });
    return model === "Utilizador" ? withNome(row) : row;
  }
  async removeVote(id) {
    return this.prisma.voto.delete({ where: { idVoto: id } });
  }
  async update(model, id, input) {
    const key = primaryKeys[model];
    if (!key) throw new Error(`Unknown Prisma model: ${model}`);
    const updated = await this.delegate(model).update({ where: { [key]: id }, data: input });
    return model === "Utilizador" ? withNome(updated) : updated;
  }
  async delete(model, id) {
    const key = primaryKeys[model];
    if (!key) throw new Error(`Unknown Prisma model: ${model}`);
    return this.delegate(model).delete({ where: { [key]: id } });
  }
}
