import { Button, Select } from "../../../components/common";

export function CloseSprintModal({
  open,
  selectedSprintLabel,
  doneStoriesCount,
  incompleteStoriesCount,
  incompletePolicy,
  onIncompletePolicyChange,
  plannedTargetSprints,
  targetSprintId,
  onTargetSprintIdChange,
  formatDateRange,
  isMutatingSprint,
  onClose,
  onSubmit,
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <form
        onSubmit={onSubmit}
        onClick={(e) => e.stopPropagation()}
        className="bg-bg-surface border border-border-subtle rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4"
      >
        <div className="space-y-1">
          <h3 className="text-base font-bold text-fg-primary">Concluir {selectedSprintLabel}</h3>
          <p className="text-xs text-fg-secondary">
            {doneStoriesCount} história(s) concluída(s) · {incompleteStoriesCount} história(s) por
            concluir.
          </p>
        </div>

        {incompleteStoriesCount > 0 && (
          <div className="space-y-3 p-3.5 rounded-xl bg-bg-page border border-border-subtle text-xs">
            <p className="font-semibold text-fg-primary">
              O que pretende fazer com as {incompleteStoriesCount} história(s) não concluída(s)?
            </p>

            <label className="flex items-center gap-2 cursor-pointer text-fg-primary">
              <input
                type="radio"
                name="incompletePolicy"
                checked={incompletePolicy === "BACKLOG"}
                onChange={() => onIncompletePolicyChange("BACKLOG")}
              />
              <span>Devolver ao Product Backlog</span>
            </label>

            <label
              className={`flex items-center gap-2 ${
                plannedTargetSprints.length === 0
                  ? "opacity-50 cursor-not-allowed"
                  : "cursor-pointer text-fg-primary"
              }`}
            >
              <input
                type="radio"
                name="incompletePolicy"
                disabled={plannedTargetSprints.length === 0}
                checked={incompletePolicy === "NEXT_SPRINT"}
                onChange={() => onIncompletePolicyChange("NEXT_SPRINT")}
              />
              <span>Mover para Sprint planeado</span>
            </label>

            {incompletePolicy === "NEXT_SPRINT" && plannedTargetSprints.length > 0 && (
              <Select
                options={plannedTargetSprints.map((sp) => ({
                  value: sp.idSprint,
                  label: `Sprint ${sp.numeroSprint} (${formatDateRange(sp.dataInicio, sp.dataFim)})`,
                }))}
                value={targetSprintId}
                onChange={(val) => onTargetSprintIdChange(val)}
              />
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={isMutatingSprint}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" loading={isMutatingSprint}>
            Confirmar conclusão
          </Button>
        </div>
      </form>
    </div>
  );
}
