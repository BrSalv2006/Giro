import { Avatar } from "../../../components/common";

export function OverviewActivityCard({ nextRelease, recentActivityCards, nextReleaseDateLabel }) {
  return (
    <div className="lg:col-span-12 bg-bg-surface border border-border-subtle rounded-xl p-5 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-border-subtle">
        <div>
          <h2 className="text-base font-semibold text-fg-primary">
            Atividade Recente e Entregas Previstas
          </h2>
          <p className="text-xs text-fg-secondary">
            Histórico em tempo real de transições de requisitos e marcos do roadmap
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs px-2.5 py-1 rounded bg-tone-accent-bg text-tone-accent-fg font-medium border border-tone-accent-border">
            Próxima Release: {nextRelease?.tituloRelease || "Por definir"}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {recentActivityCards.map((card) => (
          <div
            key={card.id}
            className="p-3.5 rounded-lg border border-border-subtle bg-bg-page/50 hover:bg-bg-page transition-colors"
          >
            <div className="flex items-center justify-between mb-2">
              <Avatar name={card.userName} initials={card.initials} size={28} />
              <span className="text-[11px] text-fg-secondary">{card.timeLabel}</span>
            </div>
            <p className="text-xs font-semibold text-fg-primary">{card.title}</p>
            <p className="text-xs text-fg-secondary mt-1 line-clamp-2">{card.summary}</p>
          </div>
        ))}

        <div className="p-3.5 rounded-lg border border-tone-warning-border bg-tone-warning-bg/40">
          <div className="flex items-center justify-between mb-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-tone-warning-bg text-tone-warning-fg border border-tone-warning-border">
              {nextRelease?.marcoCritico ? "MARCO CRÍTICO" : "RELEASE"}
            </span>
            <span className="text-[11px] text-tone-warning-fg font-medium">
              {nextReleaseDateLabel}
            </span>
          </div>
          <p className="text-xs font-semibold text-tone-warning-fg">
            {nextRelease?.tituloRelease || "Próxima Release"}
          </p>
          <p className="text-xs text-fg-secondary mt-1 line-clamp-2">
            {nextRelease?.descricao || "Sem descrição de release disponível."}
          </p>
        </div>
      </div>
    </div>
  );
}
