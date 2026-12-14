import { cn } from "../../utils/cn.js";

// Mapeamento dos 5 estados oficiais de funcionalidade
const STATUS_CONFIG = {
  pending: {
    label: "Por analisar",
    badgeClass: "bg-bg-disabled-emphasis text-fg-primary",
    dotClass: "bg-border-control",
  },
  analysis: {
    label: "Em análise",
    badgeClass: "bg-tone-warning-bg text-tone-warning-fg",
    dotClass: "bg-tone-warning-solid",
  },
  approved: {
    label: "Aprovado",
    badgeClass: "bg-tone-info-bg text-tone-info-fg",
    dotClass: "bg-tone-info-solid",
  },
  planned: {
    label: "Planeado",
    badgeClass: "bg-tone-accent-bg text-tone-accent-fg",
    dotClass: "bg-tone-accent-solid",
  },
  development: {
    label: "Em desenvolvimento",
    badgeClass: "bg-tone-accent-bg text-tone-accent-fg",
    dotClass: "bg-tone-accent-solid",
  },
  complete: {
    label: "Concluído",
    badgeClass: "bg-tone-success-bg text-tone-success-fg",
    dotClass: "bg-tone-success-solid",
  },
  rejected: {
    label: "Rejeitado",
    badgeClass: "bg-tone-danger-bg text-tone-danger-fg",
    dotClass: "bg-tone-danger-solid",
  },
};

// Normaliza variações de estado para a chave oficial
const STATUS_ALIASES = {
  pending: "pending",
  submetido: "pending",
  backlog: "pending",
  todo: "pending",
  "por-analisar": "pending",
  por_analisar: "pending",
  analysis: "analysis",
  "em-analise": "analysis",
  em_analise: "analysis",
  em_revisao: "analysis",
  review: "analysis",
  approved: "approved",
  aprovado: "approved",
  planned: "planned",
  planeado: "planned",
  development: "development",
  in_progress: "development",
  em_progresso: "development",
  "em-desenvolvimento": "development",
  em_desenvolvimento: "development",
  complete: "complete",
  completed: "complete",
  done: "complete",
  concluido: "complete",
  concluído: "complete",
  rejected: "rejected",
  rejeitado: "rejected",
  blocked: "rejected",
  bloqueado: "rejected",
};

// Badge de estado de funcionalidade do GIRO
export function StatusBadge({
  status = "pending",
  style = "pill",
  showDot = false,
  children,
  className,
  ...props
}) {
  const normalizedKey =
    typeof status === "string"
      ? STATUS_ALIASES[status.toLowerCase().trim()] || "pending"
      : "pending";

  const currentConfig = STATUS_CONFIG[normalizedKey] || STATUS_CONFIG.pending;

  const radiusClass = style === "subtle" ? "rounded-md" : "rounded-full";

  return (
    <span
      className={cn(
        // Base: dimensões compactas, tipografia consistente
        "inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-semibold select-none leading-tight whitespace-nowrap",
        // Formato (Pill ou Subtle)
        radiusClass,
        // Cores do estado correspondente
        currentConfig.badgeClass,
        className,
      )}
      {...props}
    >
      {showDot && (
        <span
          className={cn("w-1.5 h-1.5 rounded-full shrink-0", currentConfig.dotClass)}
          aria-hidden="true"
        />
      )}
      <span>{children || currentConfig.label}</span>
    </span>
  );
}

export default StatusBadge;
