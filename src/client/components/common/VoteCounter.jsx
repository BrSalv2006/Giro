import { useState } from "react";
import { cn } from "../../utils/cn.js";
import { ArrowUp } from "./Icons.jsx";

// Contador de voto único por utilizador e pedido
export function VoteCounter({
  votes = 0,
  initialVoted = false,
  onVote,
  disabled = false,
  allowToggle = true,
  className,
  ...props
}) {
  const [hasVoted, setHasVoted] = useState(Boolean(initialVoted));
  const [count, setCount] = useState(Number(votes) || 0);
  const [prevProps, setPrevProps] = useState({ initialVoted, votes });

  // Sincroniza o estado interno quando as props mudam sem efeitos em cascata
  if (prevProps.initialVoted !== initialVoted || prevProps.votes !== votes) {
    setPrevProps({ initialVoted, votes });
    setHasVoted(Boolean(initialVoted));
    setCount(Number(votes) || 0);
  }

  const handleClick = (e) => {
    e.stopPropagation();
    if (disabled) return;

    if (hasVoted) {
      if (!allowToggle) {
        // Impede votos duplicados através de bloqueio estrito (RNF-SEG-03)
        return;
      }
      // Retira o voto único
      const newCount = Math.max(0, count - 1);
      setHasVoted(false);
      setCount(newCount);
      onVote?.(false, newCount);
    } else {
      // Regista o voto único (RNF-SEG-03)
      const newCount = count + 1;
      setHasVoted(true);
      setCount(newCount);
      onVote?.(true, newCount);
    }
  };

  const tooltipText = hasVoted
    ? "Voto registado (máx. 1 voto por pedido)"
    : "Votar nesta funcionalidade";

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      aria-pressed={hasVoted}
      aria-label={
        hasVoted
          ? `Votado (${count} votos). Voto único por utilizador.`
          : `Votar nesta funcionalidade (${count} votos).`
      }
      title={tooltipText}
      className={cn(
        // Estrutura base
        "group relative inline-flex flex-col items-center justify-center select-none",
        "min-w-[44px] min-h-[52px] px-2.5 py-1.5 rounded-lg border transition-all duration-150",
        "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring focus-visible:ring-offset-1",
        // Estado sem voto
        !hasVoted && [
          "bg-bg-surface border-border-subtle text-fg-primary",
          "hover:bg-brand-selection hover:border-brand-primary hover:text-brand-action",
          "active:bg-brand-selection",
        ],
        // Estado votado
        hasVoted && [
          "bg-brand-action border-brand-action text-white shadow-xs",
          "hover:bg-brand-hover hover:border-brand-hover",
          "active:bg-brand-pressed",
        ],
        // Estado desativado
        disabled && "opacity-50 cursor-not-allowed pointer-events-none",
        className,
      )}
      {...props}
    >
      {/* Seta ascendente de voto */}
      <ArrowUp
        size={18}
        strokeWidth={hasVoted ? 2.5 : 2}
        className={cn(
          "transition-transform duration-150",
          hasVoted
            ? "text-white scale-110"
            : "text-fg-secondary group-hover:text-brand-action group-hover:-translate-y-0.5",
        )}
      />

      {/* Contagem de votos */}
      <span
        className={cn(
          "font-bold text-xs tracking-tight leading-none mt-1",
          hasVoted ? "text-white" : "text-fg-primary group-hover:text-brand-action",
        )}
      >
        {count}
      </span>
    </button>
  );
}

export default VoteCounter;
