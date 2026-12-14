import { ArrowUp, ArrowDown, Sparkles } from "lucide-react";
import {
  Button,
  TextField,
  StatusBadge,
  VoteCounter,
  SearchIcon,
} from "../../../components/common";

export function PriorizacaoTable({
  filteredItems,
  currentUserId,
  canManageBacklog,
  selectedQuadrant,
  searchFilter,
  onSearchFilterChange,
  onManualMove,
  onVote,
  aiLoadingId,
  onAiAnalyzeItem,
  onPromoteToBacklog,
}) {
  return (
    <div className="bg-bg-surface border border-border-subtle rounded-xl p-5 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border-subtle">
        <div>
          <h2 className="text-base font-bold text-fg-primary">Tabela de Priorização e Votação</h2>
          <p className="text-xs text-fg-secondary">
            Ordenada pela pontuação ponderada de valor de negócio e suporte da comunidade (com
            controlo manual CA4.2)
          </p>
        </div>

        <div className="w-full sm:w-64">
          <TextField
            icon={<SearchIcon size={16} />}
            placeholder="Pesquisar pedido..."
            value={searchFilter}
            onChange={(e) => onSearchFilterChange(e.target.value)}
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-border-subtle text-fg-secondary uppercase tracking-wider font-semibold">
              <th className="py-2.5 px-3">Rank</th>
              <th className="py-2.5 px-3">Pedido</th>
              <th className="py-2.5 px-3">Votos</th>
              <th className="py-2.5 px-3">Impacto</th>
              <th className="py-2.5 px-3">Esforço</th>
              <th className="py-2.5 px-3">Score</th>
              <th className="py-2.5 px-3">Recomendação IA</th>
              <th className="py-2.5 px-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle/60">
            {filteredItems.map((item, idx) => {
              const userHasVoted = Boolean(currentUserId && item.votedBy?.includes(currentUserId));
              return (
                <tr key={item.id} className="hover:bg-bg-page/60 transition-colors">
                  <td className="py-3 px-3 font-bold text-fg-secondary">
                    <div className="flex items-center gap-1.5">
                      <span>#{idx + 1}</span>
                      {canManageBacklog && selectedQuadrant === "ALL" && !searchFilter.trim() && (
                        <span className="inline-flex flex-col">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => onManualMove(item.id, "up")}
                            className="p-0.5 text-fg-secondary hover:text-fg-primary disabled:opacity-25 cursor-pointer"
                            title="Subir prioridade manualmente"
                            aria-label={`Subir ${item.id}`}
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === filteredItems.length - 1}
                            onClick={() => onManualMove(item.id, "down")}
                            className="p-0.5 text-fg-secondary hover:text-fg-primary disabled:opacity-25 cursor-pointer"
                            title="Descer prioridade manualmente"
                            aria-label={`Descer ${item.id}`}
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-semibold text-fg-primary">{item.title}</div>
                    <div className="text-[11px] text-fg-secondary flex items-center gap-1.5 mt-0.5">
                      <span className="font-mono">{item.id}</span>
                      <span>•</span>
                      <StatusBadge status={item.status} />
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <VoteCounter
                      votes={item.votes}
                      initialVoted={userHasVoted}
                      onVote={(voted) => onVote(item.id, voted)}
                    />
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                        item.impact === "Alto"
                          ? "bg-tone-success-bg text-tone-success-fg"
                          : item.impact === "Médio"
                            ? "bg-tone-warning-bg text-tone-warning-fg"
                            : "bg-tone-danger-bg text-tone-danger-fg"
                      }`}
                    >
                      {item.impact}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-medium text-fg-primary">{item.effort}</td>
                  <td className="py-3 px-3 font-bold text-brand-action">{item.score} / 10</td>
                  <td className="py-3 px-3">
                    <div className="space-y-0.5">
                      <span className="inline-flex items-center gap-1 text-[11px] text-tone-accent-fg bg-tone-accent-bg px-2 py-0.5 rounded font-medium">
                        <Sparkles className="w-3 h-3 text-tone-accent-fg shrink-0" />
                        <span>{item.aiRecommendation}</span>
                      </span>
                      {item.aiConfidence !== "—" && (
                        <div className="text-[10px] text-fg-secondary">{item.aiConfidence}</div>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {canManageBacklog && (
                        <>
                          <Button
                            variant="secondary"
                            className="text-xs py-1 px-2.5 h-8"
                            loading={aiLoadingId === item.id}
                            onClick={() => onAiAnalyzeItem(item)}
                          >
                            Sugerir IA
                          </Button>
                          <Button
                            variant="primary"
                            className="text-xs py-1 px-3 h-8"
                            onClick={() => onPromoteToBacklog(item)}
                          >
                            Promover
                          </Button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
