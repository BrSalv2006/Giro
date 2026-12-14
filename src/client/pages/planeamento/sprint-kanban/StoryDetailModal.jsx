import { AlertTriangle } from "lucide-react";
import { Button, Avatar } from "../../../components/common";

export function StoryDetailModal({ story, statusLabel, onClose }) {
  if (!story) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-bg-surface border border-border-subtle rounded-xl max-w-lg w-full p-6 shadow-xl space-y-4"
      >
        <div className="flex items-center justify-between border-b border-border-subtle pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-bold bg-brand-selection text-brand-action px-2 py-0.5 rounded">
              {story.id}
            </span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-bg-page text-fg-primary border border-border-subtle">
              {story.points || 0} Story Points
            </span>
          </div>
          <button
            onClick={onClose}
            className="text-fg-secondary hover:text-fg-primary text-sm font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div>
          <h3 className="text-base font-bold text-fg-primary">{story.title}</h3>
          <p className="text-xs text-fg-secondary mt-1.5 leading-relaxed">{story.description}</p>
        </div>

        {story.impediment && (
          <div className="p-3 bg-brand-selection border border-brand-primary/30 rounded-lg text-xs text-brand-action font-semibold flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Bloqueio Ativo</div>
              <div className="font-normal text-fg-primary mt-0.5">{story.impediment}</div>
            </div>
          </div>
        )}

        <div className="p-3 bg-bg-page rounded-lg space-y-2 text-xs border border-border-subtle">
          <div className="flex justify-between">
            <span className="text-fg-secondary">Responsável:</span>
            <span className="font-semibold text-fg-primary flex items-center gap-1.5">
              <Avatar
                name={story.assignee?.name || "Por atribuir"}
                initials={story.assignee?.initials}
                size={20}
              />
              {story.assignee?.name || "Por atribuir"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-fg-secondary">Prioridade:</span>
            <span className="font-semibold text-fg-primary">{story.priority}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-fg-secondary">Estado Técnico:</span>
            <span className="font-semibold text-brand-action">{statusLabel}</span>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-border-subtle">
          <Button variant="secondary" onClick={onClose}>
            Fechar
          </Button>
        </div>
      </div>
    </div>
  );
}
