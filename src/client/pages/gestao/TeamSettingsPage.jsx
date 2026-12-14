import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Avatar, Button, TextField, Toggle } from "../../components/common";
import { useAuth, ROLES, ROLE_LABELS, getRoleLabel } from "../../context/AuthContext.jsx";
import { useData } from "../../context/DataContext.jsx";
import { GeneralTab } from "./team-settings/GeneralTab.jsx";
import { MembersTab } from "./team-settings/MembersTab.jsx";
import { PermissionsTab } from "./team-settings/PermissionsTab.jsx";
import { AuditLogsTab } from "./team-settings/AuditLogsTab.jsx";

export function TeamSettingsPage() {
  const navigate = useNavigate();
  const { currentUser, role, roleLabel } = useAuth();
  const dataContext = useData();

  const workspaceConfig = dataContext.workspaceConfig || {};
  const projectName = workspaceConfig.projectName || "Plataforma de Produto";
  const configuredTeamName = workspaceConfig.teamName || "Equipa Principal";

  const [activeTab, setActiveTab] = useState("geral");
  const members = useMemo(() => dataContext.users || [], [dataContext.users]);
  const logs = useMemo(() => dataContext.logs || [], [dataContext.logs]);
  const sprints = useMemo(() => dataContext.sprints || [], [dataContext.sprints]);
  const activeSprintLabel = dataContext.activeSprintLabel || "Sem sprint ativo";
  const activeSprintDateRange = dataContext.activeSprintDateRange || "Sem datas definidas";

  const adminMember = useMemo(
    () =>
      members.find((m) => m.role === ROLES.ADMIN || m.role === "ADMIN" || m.roleCode === "P05") ||
      null,
    [members],
  );
  const poMember = useMemo(
    () => members.find((m) => m.role === ROLES.PRODUCT_OWNER || m.roleCode === "P01") || null,
    [members],
  );

  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [logSearch, setLogSearch] = useState("");

  const [teamName, setTeamName] = useState(configuredTeamName);
  const [visibility, setVisibility] = useState(
    workspaceConfig.visibility || "Privada · Apenas membros",
  );
  const [timezone, setTimezone] = useState(workspaceConfig.timezone || "Europa/Lisboa (GMT+0)");
  const [description, setDescription] = useState(
    workspaceConfig.description ||
      "Equipa responsável pela evolução contínua e entregas do produto.",
  );

  const [notifySprintMilestones, setNotifySprintMilestones] = useState(true);
  const [notifyBlockers, setNotifyBlockers] = useState(true);
  const [notifyDigest, setNotifyDigest] = useState(false);

  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("Programador");

  const isAdmin = role === ROLES?.ADMIN || role === "ADMIN";
  const isClient = role === ROLES?.CLIENT || role === "CLIENT";

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (entry) =>
        (entry.action || "").toLowerCase().includes(q) ||
        (entry.resource || "").toLowerCase().includes(q) ||
        (entry.userName || "").toLowerCase().includes(q),
    );
  }, [logs, logSearch]);

  const showSuccess = (msg) => {
    setErrorMsg("");
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(""), 3500);
  };

  const showError = (msg) => {
    setFeedbackMsg("");
    setErrorMsg(msg);
    setTimeout(() => setErrorMsg(""), 4000);
  };

  const handleSaveGeneral = (e) => {
    e?.preventDefault();
    if (dataContext.updateWorkspaceConfig) {
      dataContext.updateWorkspaceConfig({
        teamName: teamName.trim() || "Equipa Principal",
        visibility: visibility.trim() || "Privada · Apenas membros",
        timezone: timezone.trim() || "Europa/Lisboa (GMT+0)",
        description: description.trim(),
      });
    }
    showSuccess("✓ Informações da equipa atualizadas com sucesso!");
  };

  const handleSendInviteRequest = (e) => {
    e?.preventDefault();
    if (!inviteEmail) return;

    const adminTarget = adminMember ? ` (${adminMember.name})` : "";
    showSuccess(
      `✓ Pedido de convite para ${inviteEmail} (${inviteRole}) encaminhado ao Administrador${adminTarget}.`,
    );
    setShowInviteModal(false);
    setInviteEmail("");
  };

  const handleRoleChange = async (member, newRoleCode) => {
    if (!dataContext.updateUserRoleOrStatus) return;
    try {
      await dataContext.updateUserRoleOrStatus(member.id, { role: newRoleCode });
      showSuccess(`✓ Papel de ${member.name} atualizado para ${getRoleLabel(newRoleCode)}.`);
    } catch (err) {
      showError(err.message || "Não foi possível atualizar o papel do utilizador.");
    }
  };

  const handleToggleActive = async (member) => {
    if (!dataContext.updateUserRoleOrStatus) return;
    const nextActive = member.active === false;
    try {
      await dataContext.updateUserRoleOrStatus(member.id, { active: nextActive });
      showSuccess(
        `✓ Conta de ${member.name} ${nextActive ? "reativada" : "desativada"} com sucesso.`,
      );
    } catch (err) {
      showError(err.message || "Não foi possível alterar o estado da conta.");
    }
  };

  return (
    <div className="w-full space-y-6 select-none">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border-subtle pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-fg-secondary mb-1">
            <span>{projectName}</span>
            <span>/</span>
            <span className="font-medium text-fg-primary">{configuredTeamName}</span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-bold text-fg-primary tracking-tight">
            Definições da Equipa
          </h1>
          <p className="text-sm text-fg-secondary mt-1">
            Gestão de membros, permissões por papel, auditoria, fluxo de trabalho e integrações.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate(-1)}
          className="self-start md:self-auto text-sm font-medium text-brand-action hover:underline cursor-pointer"
        >
          ← Voltar
        </button>
      </div>

      {/* Mensagens de Feedback */}
      {feedbackMsg && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-tone-success-bg text-tone-success-fg border border-tone-success-border text-sm font-medium animate-in fade-in duration-200"
        >
          {feedbackMsg}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-feedback-errorBg text-feedback-errorFg border border-feedback-errorBorder text-sm font-medium"
        >
          {errorMsg}
        </div>
      )}

      <div className="p-5 rounded-2xl bg-bg-surface border border-border-subtle shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-4">
          <Avatar
            name={currentUser?.name || "Utilizador"}
            size={40}
            shape="circle"
            className="bg-brand-selection text-brand-action border border-brand-primary/30"
          />

          <div className="space-y-0.5">
            <h2 className="text-sm sm:text-base font-bold text-fg-primary">
              Está a consultar como {currentUser?.name || "Utilizador"} ({roleLabel})
            </h2>
            <p className="text-xs sm:text-sm text-fg-secondary max-w-2xl leading-relaxed">
              {isAdmin
                ? "Como Administrador do Sistema, dispõe de privilégios totais para gerir utilizadores, atribuir permissões e consultar logs de auditoria."
                : `Pode consultar as definições da equipa. A gestão de contas e permissões é reservada ao Administrador do Sistema${adminMember ? ` (${adminMember.name})` : ""}.`}
            </p>
          </div>
        </div>

        <div className="shrink-0 self-start sm:self-center">
          <span
            className={`px-3 py-1 rounded-md text-xs font-semibold uppercase tracking-wider ${
              isAdmin
                ? "bg-brand-selection text-brand-action border border-brand-primary/30"
                : "bg-bg-page text-fg-secondary border border-border-subtle"
            }`}
          >
            {isAdmin ? "Acesso Total" : "Só de leitura"}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Barra Lateral do Menu de Definições */}
        <aside className="lg:col-span-4 xl:col-span-3 space-y-5">
          <nav
            aria-label="Menu de definições da equipa"
            className="p-3 bg-bg-surface rounded-2xl border border-border-subtle shadow-xs space-y-1"
          >
            <div className="px-3 py-2 text-[11px] font-bold text-fg-secondary uppercase tracking-wider">
              DEFINIÇÕES DA EQUIPA
            </div>

            {[
              { id: "geral", label: "Geral" },
              { id: "membros", label: "Membros e funções" },
              { id: "permissoes", label: "Permissões" },
              { id: "auditoria", label: "Logs de auditoria" },
              { id: "sprints", label: "Sprints e fluxo de trabalho" },
              { id: "notificacoes", label: "Notificações da equipa" },
              { id: "integracoes", label: "Integrações" },
            ].map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                    isActive
                      ? "bg-brand-selection text-brand-action font-semibold"
                      : "text-fg-secondary hover:text-fg-primary hover:bg-bg-page"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className={isActive ? "text-brand-action font-bold" : "text-fg-disabled"}>
                    ›
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Cartão de Apoio / Administrador */}
          <div className="p-5 rounded-2xl bg-bg-surface border border-border-subtle shadow-xs space-y-3.5">
            <h3 className="text-sm font-bold text-fg-primary">Precisa de alterar algo?</h3>

            {adminMember ? (
              <div className="flex items-center gap-3">
                <Avatar
                  name={adminMember.name}
                  size={36}
                  shape="circle"
                  className="bg-brand-selection text-brand-action border border-brand-primary/30"
                />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-fg-primary truncate">
                    {adminMember.name}
                  </div>
                  <div className="text-xs text-fg-secondary">Administrador do Sistema</div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-fg-secondary">
                A listagem de administradores não está disponível para o seu nível de acesso.
              </p>
            )}

            <p className="text-xs text-fg-secondary leading-relaxed">
              Envie um pedido ao Administrador do Sistema para atualizar a equipa ou alterar
              permissões.
            </p>

            <button
              type="button"
              onClick={() => setShowInviteModal(true)}
              className="text-xs font-semibold text-brand-action hover:underline cursor-pointer block"
            >
              Contactar administrador →
            </button>
          </div>
        </aside>

        {/* Painel Central das Definições */}
        <main className="lg:col-span-8 xl:col-span-9 space-y-6">
          {activeTab === "geral" && (
            <GeneralTab
              isAdmin={isAdmin}
              teamName={teamName}
              setTeamName={setTeamName}
              visibility={visibility}
              setVisibility={setVisibility}
              timezone={timezone}
              setTimezone={setTimezone}
              description={description}
              setDescription={setDescription}
              projectName={projectName}
              membersCount={members.length}
              adminMember={adminMember}
              poMember={poMember}
              activeSprintLabel={activeSprintLabel}
              activeSprintDateRange={activeSprintDateRange}
              sprintsCount={sprints.length}
              handleSaveGeneral={handleSaveGeneral}
              onNavigateSprint={() => navigate("/sprint")}
              onOpenPermissions={() => setActiveTab("permissoes")}
            />
          )}

          {activeTab === "membros" && (
            <MembersTab
              members={members}
              isAdmin={isAdmin}
              isClient={isClient}
              adminMember={adminMember}
              onOpenInvite={() => setShowInviteModal(true)}
              onRoleChange={handleRoleChange}
              onToggleActive={handleToggleActive}
            />
          )}

          {activeTab === "permissoes" && <PermissionsTab />}

          {activeTab === "auditoria" && (
            <AuditLogsTab
              isClient={isClient}
              logSearch={logSearch}
              setLogSearch={setLogSearch}
              filteredLogs={filteredLogs}
            />
          )}

          {/* TAB 5: SPRINTS E FLUXO DE TRABALHO */}
          {activeTab === "sprints" && (
            <section className="p-6 rounded-2xl bg-bg-surface border border-border-subtle shadow-xs space-y-5">
              <div>
                <h2 className="text-xl font-bold text-fg-primary">Sprints e Fluxo de Trabalho</h2>
                <p className="text-xs text-fg-secondary mt-1">
                  Ciclos de desenvolvimento ágil, estados do quadro e convenções de estimativa.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-bg-page border border-border-subtle">
                  <div className="text-xs text-fg-secondary font-medium">Sprint Atual</div>
                  <div className="text-lg font-bold text-fg-primary mt-1">{activeSprintLabel}</div>
                  <div className="text-xs text-fg-secondary mt-0.5">{activeSprintDateRange}</div>
                </div>

                <div className="p-4 rounded-xl bg-bg-page border border-border-subtle">
                  <div className="text-xs text-fg-secondary font-medium">Sprints Criados</div>
                  <div className="text-lg font-bold text-fg-primary mt-1">{sprints.length}</div>
                  <div className="text-xs text-fg-secondary mt-0.5">
                    Geridos na timeline do Kanban
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-bg-page border border-border-subtle">
                  <div className="text-xs text-fg-secondary font-medium">Métrica de Estimativa</div>
                  <div className="text-lg font-bold text-fg-primary mt-1">Story Points</div>
                  <div className="text-xs text-fg-secondary mt-0.5">
                    Sequência Fibonacci adaptada
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-bg-page border border-border-subtle space-y-3">
                <h3 className="text-sm font-bold text-fg-primary">
                  Etapas do Quadro Kanban do Sprint
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                  <div className="p-3 bg-bg-surface rounded-lg border border-border-subtle font-medium text-fg-primary">
                    1. Por fazer
                  </div>
                  <div className="p-3 rounded-lg border border-border-subtle font-medium text-tone-accent-fg bg-tone-accent-bg/30">
                    2. Em desenvolvimento
                  </div>
                  <div className="p-3 rounded-lg border border-border-subtle font-medium text-tone-warning-fg bg-tone-warning-bg/30">
                    3. Em revisão
                  </div>
                  <div className="p-3 rounded-lg border border-border-subtle font-medium text-tone-success-fg bg-tone-success-bg/30">
                    4. Concluído
                  </div>
                </div>
              </div>

              <Button
                variant="primary"
                className="h-10 px-5 text-xs font-semibold"
                onClick={() => navigate("/sprint")}
              >
                Abrir Quadro do Sprint no Kanban →
              </Button>
            </section>
          )}

          {/* TAB 6: NOTIFICAÇÕES DA EQUIPA */}
          {activeTab === "notificacoes" && (
            <section className="p-6 rounded-2xl bg-bg-surface border border-border-subtle shadow-xs space-y-5">
              <div>
                <h2 className="text-xl font-bold text-fg-primary">Notificações da Equipa</h2>
                <p className="text-xs text-fg-secondary mt-1">
                  Controlo de envio de alertas e avisos de ciclo de Sprint.
                </p>
              </div>

              <div className="space-y-4 divide-y divide-border-subtle">
                <div className="flex items-center justify-between pt-3">
                  <div>
                    <h3 className="text-sm font-semibold text-fg-primary">
                      Marcos e encerramentos de Sprint
                    </h3>
                    <p className="text-xs text-fg-secondary">
                      Avisar toda a equipa antes do encerramento oficial do sprint.
                    </p>
                  </div>
                  <Toggle
                    checked={notifySprintMilestones}
                    onChange={setNotifySprintMilestones}
                    aria-label="Alternar marcos de sprint"
                  />
                </div>

                <div className="flex items-center justify-between pt-3">
                  <div>
                    <h3 className="text-sm font-semibold text-fg-primary">
                      Bloqueios e impedimentos críticos
                    </h3>
                    <p className="text-xs text-fg-secondary">
                      Alertar o Scrum Master quando uma tarefa for marcada com impedimento.
                    </p>
                  </div>
                  <Toggle
                    checked={notifyBlockers}
                    onChange={setNotifyBlockers}
                    aria-label="Alternar bloqueios críticos"
                  />
                </div>

                <div className="flex items-center justify-between pt-3">
                  <div>
                    <h3 className="text-sm font-semibold text-fg-primary">
                      Resumo semanal por e-mail
                    </h3>
                    <p className="text-xs text-fg-secondary">
                      Enviar todas as sextas-feiras um sumário de pedidos aprovados e velocidade
                      atingida.
                    </p>
                  </div>
                  <Toggle
                    checked={notifyDigest}
                    onChange={setNotifyDigest}
                    aria-label="Alternar resumo semanal"
                  />
                </div>
              </div>
            </section>
          )}

          {/* TAB 7: INTEGRAÇÕES */}
          {activeTab === "integracoes" && (
            <section className="p-6 rounded-2xl bg-bg-surface border border-border-subtle shadow-xs space-y-5">
              <div>
                <h2 className="text-xl font-bold text-fg-primary">Integrações Externas</h2>
                <p className="text-xs text-fg-secondary mt-1">
                  Ligações opcionais de repositórios de código, ferramentas de design e notificações
                  externas.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  {
                    name: "GitHub & GitLab",
                    desc: "Sincronização de commits e pull requests com User Stories.",
                  },
                  {
                    name: "Figma Design System",
                    desc: "Referência de ecrãs e componentes de interface.",
                  },
                  {
                    name: "Jira Software",
                    desc: "Importação ou exportação pontual de épicos e backlog.",
                  },
                  {
                    name: "Slack & MS Teams",
                    desc: "Webhooks configuráveis para alertas de sprint e pedidos.",
                  },
                ].map((integration) => (
                  <div
                    key={integration.name}
                    className="p-4 rounded-xl bg-bg-page border border-border-subtle flex items-start justify-between"
                  >
                    <div className="space-y-1">
                      <div className="font-bold text-fg-primary text-sm">{integration.name}</div>
                      <p className="text-xs text-fg-secondary">{integration.desc}</p>
                      <span className="inline-block text-[11px] font-medium text-fg-secondary bg-bg-surface border border-border-subtle px-2 py-0.5 rounded">
                        Não configurado
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </main>
      </div>

      {/* Modal de Pedido de Convite / Contactar Administrador */}
      {showInviteModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-w-md w-full bg-bg-surface rounded-2xl border border-border-subtle p-6 shadow-xl space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-fg-primary">Pedir Convite de Membro</h3>
              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                className="p-1 rounded-lg text-fg-secondary hover:text-fg-primary hover:bg-bg-page cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-fg-secondary leading-relaxed">
              Indique o endereço de e-mail do colaborador e a função pretendida. O pedido será
              encaminhado para validação pelo Administrador do Sistema
              {adminMember ? ` (${adminMember.name})` : ""}.
            </p>

            <form onSubmit={handleSendInviteRequest} className="space-y-3.5">
              <TextField
                label="E-mail do colaborador"
                type="email"
                placeholder="nome@empresa.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                required
              />

              <div className="space-y-1">
                <label className="text-xs font-medium text-fg-primary">Função sugerida</label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-border-subtle bg-bg-surface text-sm text-fg-primary focus:outline-none focus:ring-2 focus:ring-brand-action/20"
                >
                  <option value={ROLE_LABELS.DEVELOPER}>Programador (Desenvolvimento)</option>
                  <option value={ROLE_LABELS.SCRUM_MASTER}>Scrum Master (Facilitação)</option>
                  <option value={ROLE_LABELS.PRODUCT_OWNER}>Product Owner (Produto)</option>
                  <option value={ROLE_LABELS.CLIENT}>Cliente Final (Votação e Feedback)</option>
                  <option value={ROLE_LABELS.ADMIN}>Administrador do Sistema</option>
                </select>
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <Button
                  type="button"
                  variant="secondary"
                  className="h-10 px-4 text-xs font-medium"
                  onClick={() => setShowInviteModal(false)}
                >
                  Cancelar
                </Button>
                <Button type="submit" variant="primary" className="h-10 px-4 text-xs font-semibold">
                  Enviar pedido ao Admin
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default TeamSettingsPage;
