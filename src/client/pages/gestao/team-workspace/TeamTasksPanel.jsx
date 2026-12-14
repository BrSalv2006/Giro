import { StatusBadge } from "../../../components/common";

export function TeamTasksPanel({ selectedMemberName, visibleMemberTasks }) {
  return (
    <section className="bg-bg-surface border border-border-subtle rounded-2xl p-5 shadow-xs space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-fg-primary">
          {selectedMemberName === "ALL"
            ? "Tarefas Ativas do Sprint"
            : `Tarefas de ${selectedMemberName}`}
        </h3>
        <span className="text-xs text-fg-secondary font-medium">
          {visibleMemberTasks.length} item(ns)
        </span>
      </div>

      {visibleMemberTasks.length === 0 ? (
        <p className="text-xs text-fg-secondary bg-bg-page p-3 rounded-lg border border-border-subtle">
          Nenhuma User Story atribuída neste momento.
        </p>
      ) : (
        <div className="space-y-2.5">
          {visibleMemberTasks.map((story) => (
            <div
              key={story.id}
              className="p-3 rounded-xl border border-border-subtle bg-bg-page/55 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold text-brand-action bg-brand-selection px-1.5 py-0.5 rounded">
                  {story.id}
                </span>
                <StatusBadge status={story.status} />
              </div>
              <p className="text-xs font-semibold text-fg-primary leading-snug">{story.title}</p>
              <div className="flex items-center justify-between text-[11px] text-fg-secondary">
                <span>{story.assignee?.name || "Por atribuir"}</span>
                <span>{story.points ? `${story.points} SP` : "Por estimar"}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
