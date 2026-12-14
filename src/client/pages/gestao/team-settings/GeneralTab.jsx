import { Avatar, Button, TextField, User } from "../../../components/common";

// Separador Geral das definições da equipa
export function GeneralTab({
  isAdmin,
  teamName,
  setTeamName,
  visibility,
  setVisibility,
  timezone,
  setTimezone,
  description,
  setDescription,
  projectName,
  membersCount,
  adminMember,
  poMember,
  activeSprintLabel,
  activeSprintDateRange,
  sprintsCount,
  handleSaveGeneral,
  onNavigateSprint,
  onOpenPermissions,
}) {
  return (
    <div className="space-y-6">
      <section className="p-6 rounded-2xl bg-bg-surface border border-border-subtle shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
          <h2 className="text-xl font-bold text-fg-primary">Informações da equipa</h2>
          <span className="text-xs text-fg-secondary flex items-center gap-1.5 bg-bg-page px-2.5 py-1 rounded-md">
            <User size={14} />
            <span>
              {isAdmin ? "Pode editar como Administrador" : "Apenas o Administrador pode editar"}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-4">
          <Avatar
            name={teamName}
            size={48}
            shape="circle"
            className="bg-brand-selection text-brand-action font-bold text-base border-2 border-brand-primary/30"
          />
          <div>
            <h3 className="text-base font-bold text-fg-primary">{teamName}</h3>
            <p className="text-xs text-fg-secondary">
              {membersCount} utilizadores registados · {projectName}
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveGeneral} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <TextField
              label="Nome da equipa"
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              disabled={!isAdmin}
              className={isAdmin ? "" : "bg-bg-page opacity-80 cursor-not-allowed"}
            />

            <TextField
              label="Visibilidade"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value)}
              disabled={!isAdmin}
              className={isAdmin ? "" : "bg-bg-page opacity-80 cursor-not-allowed"}
            />

            <TextField
              label="Fuso horário"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              disabled={!isAdmin}
              className={isAdmin ? "" : "bg-bg-page opacity-80 cursor-not-allowed"}
            />
          </div>

          <TextField
            label="Descrição"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={!isAdmin}
            className={isAdmin ? "" : "bg-bg-page opacity-80 cursor-not-allowed"}
          />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <p className="text-xs text-fg-secondary">
              {isAdmin
                ? "Todas as alterações são aplicadas imediatamente no espaço de trabalho."
                : `As alterações a estes dados devem ser solicitadas ao Administrador${adminMember ? ` (${adminMember.name})` : ""}.`}
            </p>

            {isAdmin && (
              <Button type="submit" variant="primary" className="h-10 px-5 text-xs font-semibold">
                Guardar alterações
              </Button>
            )}
          </div>
        </form>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-5 rounded-2xl bg-bg-surface border border-border-subtle shadow-xs space-y-4">
          <h3 className="text-base font-bold text-fg-primary">Sprints e fluxo de trabalho</h3>

          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold text-fg-primary">{activeSprintLabel}</span>
            <span className="text-fg-secondary text-xs">{activeSprintDateRange}</span>
          </div>

          <p className="text-xs text-fg-secondary bg-bg-page p-2.5 rounded-lg border border-border-subtle">
            Por fazer → Em desenvolvimento → Em revisão → Concluído
          </p>

          <div className="h-px bg-border-subtle" />

          <p className="text-xs text-fg-secondary">
            Estimativa em story points · {sprintsCount} sprint(s) registado(s)
          </p>

          <button
            type="button"
            onClick={onNavigateSprint}
            className="text-xs font-semibold text-brand-action hover:underline cursor-pointer block pt-1"
          >
            Consultar quadro do sprint →
          </button>
        </div>

        <div className="p-5 rounded-2xl bg-bg-surface border border-border-subtle shadow-xs space-y-4">
          <h3 className="text-base font-bold text-fg-primary">Permissões e segurança</h3>

          <p className="text-xs text-fg-secondary leading-relaxed">
            Acesso segmentado pelos 5 perfis de equipa com controlo de acessos baseado em papéis.
          </p>

          <p className="text-xs text-fg-secondary leading-relaxed bg-bg-page p-2.5 rounded-lg border border-border-subtle">
            {poMember ? `${poMember.name} (Product Owner)` : "Product Owner"} define prioridades do
            produto.{" "}
            {adminMember ? `${adminMember.name} (Administrador)` : "Administrador do Sistema"} gere
            contas, permissões e logs de auditoria.
          </p>

          <div className="h-px bg-border-subtle" />

          <p className="text-xs text-fg-secondary">
            Temporizador de inatividade configurado para 60 minutos.
          </p>

          <button
            type="button"
            onClick={onOpenPermissions}
            className="text-xs font-semibold text-brand-action hover:underline cursor-pointer block pt-1"
          >
            Ver matriz completa de permissões →
          </button>
        </div>
      </div>
    </div>
  );
}
