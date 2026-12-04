import { normalizePagination } from './pagination.js'

const delegates = {
	Utilizador: 'utilizador', Pedido: 'pedido', HistoricoPedido: 'historicoPedido',
	Voto: 'voto', Comentario: 'comentario', Notificacao: 'notificacao', Log: 'log',
	Sprint: 'sprint', RoadmapRelease: 'roadmapRelease', UserStory: 'userStory', Dependencia: 'dependencia',
}
const primaryKeys = {
	Utilizador: 'idUtilizador', Pedido: 'idPedido', HistoricoPedido: 'idHistorico',
	Voto: 'idVoto', Comentario: 'idComentario', Notificacao: 'idNotificacao',
	Log: 'idLog', Sprint: 'idSprint', RoadmapRelease: 'idRelease',
	UserStory: 'idTarefa', Dependencia: 'idDependencia',
}

export class PrismaRepository {
	constructor(prisma) { this.prisma = prisma }
	delegate(model) {
		const delegate = this.prisma[delegates[model]]
		if (!delegate) throw new Error(`Unknown Prisma model: ${model}`)
		return delegate
	}
	async fetchProfilesByIds(ids) {
		const uniqueIds = [...new Set(ids.filter(Boolean))]
		if (!uniqueIds.length) return new Map()
		const rows = await this.prisma.$queryRaw`
			SELECT "idUtilizador", "firstName", "lastName", papel, ativo, "dataRegisto", email, nome
			FROM public."UtilizadorPerfil"
			WHERE "idUtilizador"::text = ANY(${uniqueIds})
		`
		return new Map(rows.map((row) => [row.idUtilizador, row]))
	}
	async list(model, options = {}) {
		const { skip, take } = normalizePagination(options)
		if (model === 'Utilizador') {
			return this.prisma.$queryRaw`
				SELECT "idUtilizador", "firstName", "lastName", papel, ativo, "dataRegisto", email, nome
				FROM public."UtilizadorPerfil"
				ORDER BY "dataRegisto" DESC
				LIMIT ${take} OFFSET ${skip}
			`
		}
		const include = {
			Pedido: { autor: true, votos: true, comentarios: { include: { utilizador: true } }, historico: true, userStories: true },
			UserStory: { pedido: true, sprint: true, responsavel: true, release: true, dependenciasOrigem: true, dependenciasDestino: true },
			Sprint: { userStories: true },
			RoadmapRelease: { userStories: true },
			Notificacao: { utilizador: true, pedido: true },
			Comentario: { utilizador: true, pedido: true },
			HistoricoPedido: { editor: true, pedido: true },
			Dependencia: { tarefaOrigem: true, tarefaDestino: true },
		}[model]
		const orderBy = model === 'Pedido' ? { dataCriacao: 'desc' }
			: model === 'HistoricoPedido' ? { dataAlteracao: 'desc' }
				: model === 'Notificacao' ? { dataCriacao: 'desc' }
					: model === 'Comentario' ? { dataCriacao: 'desc' }
						: model === 'Log' ? { dataHora: 'desc' }
							: model === 'Sprint' ? { numeroSprint: 'asc' }
								: undefined
		const rows = await this.delegate(model).findMany({
			...(include ? { include } : {}),
			...(orderBy ? { orderBy } : {}),
			skip,
			take,
		})
		if (model === 'Pedido') {
			const ids = rows.flatMap((p) => [p.idAutor, ...(p.comentarios || []).map((c) => c.idUtilizador)])
			const profiles = await this.fetchProfilesByIds(ids)
			return rows.map((p) => ({
				...p,
				autor: p.autor ? (profiles.get(p.idAutor) ?? p.autor) : null,
				comentarios: (p.comentarios || []).map((c) => ({
					...c,
					utilizador: c.utilizador ? (profiles.get(c.idUtilizador) ?? c.utilizador) : null,
				})),
			}))
		}
		if (model === 'UserStory') {
			const profiles = await this.fetchProfilesByIds(rows.map((s) => s.idResponsavel))
			return rows.map((s) => ({
				...s,
				responsavel: s.responsavel ? (profiles.get(s.idResponsavel) ?? s.responsavel) : null,
			}))
		}
		if (model === 'Notificacao' || model === 'Comentario') {
			const profiles = await this.fetchProfilesByIds(rows.map((r) => r.idUtilizador))
			return rows.map((r) => ({
				...r,
				utilizador: r.utilizador ? (profiles.get(r.idUtilizador) ?? r.utilizador) : null,
			}))
		}
		if (model === 'HistoricoPedido') {
			const profiles = await this.fetchProfilesByIds(rows.map((h) => h.idEditor))
			return rows.map((h) => ({
				...h,
				editor: h.editor ? (profiles.get(h.idEditor) ?? h.editor) : null,
			}))
		}
		return rows
	}
	async findById(model, id) {
		if (model === 'Utilizador') {
			const rows = await this.prisma.$queryRaw`
				SELECT "idUtilizador", "firstName", "lastName", papel, ativo, "dataRegisto", email, nome
				FROM public."UtilizadorPerfil"
				WHERE "idUtilizador"::text = ${id}
				LIMIT 1
			`
			return rows[0] ?? null
		}
		const key = primaryKeys[model]
		if (!key) throw new Error(`Unknown Prisma model: ${model}`)
		return this.delegate(model).findUnique({ where: { [key]: id } })
	}
	async findOne() { throw new Error('Use typed repository methods for Prisma queries') }
	async findUserByEmail(email) {
		const rows = await this.prisma.$queryRaw`
			SELECT "idUtilizador", "firstName", "lastName", papel, ativo, "dataRegisto", email, nome
			FROM public."UtilizadorPerfil"
			WHERE email = ${email}
			LIMIT 1
		`
		return rows[0] ?? null
	}
	async findVote(pedidoId, userId) { return this.delegate('Voto').findUnique({ where: { idUtilizador_idPedido: { idUtilizador: userId, idPedido: pedidoId } } }) }
	async create(model, input) { return this.delegate(model).create({ data: input }) }
	async removeVote(id) { return this.prisma.voto.delete({ where: { idVoto: id } }) }
	async update(model, id, input) {
		const key = primaryKeys[model]
		if (!key) throw new Error(`Unknown Prisma model: ${model}`)
		const updated = await this.delegate(model).update({ where: { [key]: id }, data: input })
		if (model === 'Utilizador') return this.findById('Utilizador', id)
		return updated
	}
	async delete(model, id) {
		const key = primaryKeys[model]
		if (!key) throw new Error(`Unknown Prisma model: ${model}`)
		return this.delegate(model).delete({ where: { [key]: id } })
	}
}
