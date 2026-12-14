import { cn } from "../../utils/cn.js";
import { Avatar } from "./Avatar.jsx";
import { AlertCircle, Sparkles } from "./Icons.jsx";

// Cores dos badges de prioridade
function getPriorityStyle(priority) {
  if (!priority) return null;
  const p = priority.toString().toUpperCase();
  if (p.includes("P1") || p.includes("ALTA") || p.includes("MUST")) {
    return "bg-brand-selection text-brand-action border-brand-border";
  }
  if (p.includes("P2") || p.includes("MÉD") || p.includes("MED") || p.includes("SHOULD")) {
    return "bg-tone-warning-bg text-tone-warning-fg border-tone-warning-border";
  }
  return "bg-tone-accent-bg text-tone-accent-fg border-tone-accent-border";
}

// Cartão Kanban de User Story com progresso e bloqueios
export function StoryCard({
  code,
  title,
  storyPoints,
  assignee,
  blocked = false,
  blockedReason,
  priority,
  onClick,
  className,
  ...props
}) {
  const priorityStyle = getPriorityStyle(priority);
  const isInteractive = Boolean(onClick);

  return (
    <div
      onClick={onClick}
      role={isInteractive ? "button" : "article"}
      tabIndex={isInteractive ? 0 : undefined}
      onKeyDown={
        isInteractive
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick?.(e);
              }
            }
          : undefined
      }
      className={cn(
        // Contentor base
        "group bg-bg-surface border rounded-lg p-3.5 flex flex-col justify-between gap-2.5 transition-all duration-150",
        "border-border-subtle hover:border-border-control/70 hover:shadow-xs",
        isInteractive &&
          "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring",
        // Destaque de contorno para estado bloqueado
        blocked && "border-l-4 border-l-tone-danger-solid",
        className,
      )}
      {...props}
    >
      {/* Cabeçalho: código, prioridade e indicador de bloqueio */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap">
          {code && (
            <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-bg-page border border-border-subtle text-fg-primary uppercase tracking-wider">
              {code}
            </span>
          )}

          {priority && (
            <span
              className={cn(
                "text-[11px] font-semibold px-2 py-0.5 rounded border leading-none",
                priorityStyle,
              )}
            >
              {priority}
            </span>
          )}
        </div>

        {/* Distintivo de alerta de impedimento */}
        {blocked && (
          <div
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-tone-danger-bg text-tone-danger-fg border border-tone-danger-border text-[11px] font-semibold"
            title={blockedReason || "Item com impedimento ativo"}
            aria-label={`Impedimento: ${blockedReason || "Bloqueado"}`}
          >
            <AlertCircle size={13} className="shrink-0 text-tone-danger-fg" />
            <span>Bloqueado</span>
          </div>
        )}
      </div>

      {/* Título principal */}
      <h4 className="font-medium text-sm text-fg-primary leading-snug line-clamp-2 my-0 group-hover:text-brand-action transition-colors">
        {title}
      </h4>

      {/* Nota com motivo do bloqueio (se bloqueada) */}
      {blocked && blockedReason && (
        <div className="text-xs text-tone-danger-fg bg-brand-selection/50 border border-brand-border rounded px-2.5 py-1 leading-tight flex items-start gap-1.5">
          <span className="font-semibold shrink-0">Motivo:</span>
          <span className="truncate">{blockedReason}</span>
        </div>
      )}

      {/* Rodapé: pontos de história e avatar do responsável */}
      <div className="flex items-center justify-between gap-2 pt-1 border-t border-border-subtle/50 mt-1">
        {/* Pontos de história */}
        {storyPoints !== undefined && storyPoints !== null ? (
          <div
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-bg-page border border-border-subtle text-fg-secondary text-xs font-semibold"
            title={`${storyPoints} Story Points`}
          >
            <Sparkles size={12} className="text-brand-primary" />
            <span>{storyPoints} SP</span>
          </div>
        ) : (
          <div />
        )}

        {/* Avatar do responsável */}
        {assignee && (
          <div className="flex items-center gap-1.5" title={assignee.name || "Responsável"}>
            <span className="text-xs text-fg-secondary max-w-[120px] truncate hidden sm:inline">
              {assignee.name}
            </span>
            <Avatar name={assignee.name} src={assignee.avatar} size={28} shape="circle" />
          </div>
        )}
      </div>
    </div>
  );
}

export default StoryCard;
