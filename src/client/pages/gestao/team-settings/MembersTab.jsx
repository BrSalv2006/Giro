import { Avatar, Button } from "../../../components/common";
import { ROLE_CODES, getRoleCode, getRoleLabel } from "../../../context/AuthContext.jsx";
import { TONE_BADGES } from "../../../theme/tones.js";

const ROLE_BADGE_CLASSES = {
  PRODUCT_OWNER: `${TONE_BADGES.brand} border`,
  SCRUM_MASTER: `${TONE_BADGES.accent} border`,
  DEVELOPER: `${TONE_BADGES.info} border`,
  CLIENT: "bg-bg-page text-fg-primary border border-border-subtle",
  ADMIN: `${TONE_BADGES.success} border`,
};

const ROLE_OPTIONS = [
  { code: ROLE_CODES.PRODUCT_OWNER, label: "Product Owner" },
  { code: ROLE_CODES.SCRUM_MASTER, label: "Scrum Master" },
  { code: ROLE_CODES.DEVELOPER, label: "Programador" },
  { code: ROLE_CODES.CLIENT, label: "Cliente Final" },
  { code: ROLE_CODES.ADMIN, label: "Administrador do Sistema" },
];

// Separador de gestão de membros e papéis RBAC
export function MembersTab({
  members,
  isAdmin,
  isClient,
  adminMember,
  onOpenInvite,
  onRoleChange,
  onToggleActive,
}) {
  return (
    <section className="p-6 rounded-2xl bg-bg-surface border border-border-subtle shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border-subtle pb-4">
        <div>
          <h2 className="text-xl font-bold text-fg-primary">Membros e funções</h2>
          <p className="text-xs text-fg-secondary mt-0.5">
            {members.length} utilizadores · Papéis geridos pelo Administrador do Sistema
          </p>
        </div>

        <Button
          variant="secondary"
          className="h-10 px-4 text-xs font-semibold"
          onClick={onOpenInvite}
        >
          Pedir convite de membro
        </Button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border-subtle">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-bg-page border-b border-border-subtle text-[11px] font-bold text-fg-secondary uppercase tracking-wider">
              <th className="py-3 px-4">Membro</th>
              <th className="py-3 px-4">Função</th>
              <th className="py-3 px-4">Âmbito de atuação</th>
              <th className="py-3 px-4">Estado</th>
              {isAdmin && <th className="py-3 px-4 text-right">Gestão de Acessos</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle text-xs">
            {members.length === 0 ? (
              <tr>
                <td colSpan={isAdmin ? 5 : 4} className="py-8 px-4 text-center text-fg-secondary">
                  {isClient
                    ? "A listagem de membros internos está restrita para o perfil Cliente Final."
                    : "Nenhum utilizador carregado no momento."}
                </td>
              </tr>
            ) : (
              members.map((member) => {
                const roleCode = member.roleCode || getRoleCode(member.role);
                const badgeClass = ROLE_BADGE_CLASSES[member.role] || ROLE_BADGE_CLASSES.CLIENT;
                const isActiveAccount = member.active !== false;
                return (
                  <tr key={member.id} className="hover:bg-bg-page/50 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <Avatar
                          name={member.name}
                          size={36}
                          shape="circle"
                          className="bg-brand-selection text-brand-action border border-brand-primary/30"
                        />
                        <div>
                          <div className="font-semibold text-fg-primary text-sm">{member.name}</div>
                          <div className="text-xs text-fg-secondary">{member.email}</div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-block px-2.5 py-1 rounded text-xs font-medium ${badgeClass}`}
                      >
                        {getRoleLabel(member.role)}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-fg-secondary max-w-xs">
                      {member.scope || "Membro da plataforma"}
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1.5 text-xs text-fg-secondary font-medium">
                        <span
                          className={`w-2 h-2 rounded-full ${isActiveAccount ? "bg-tone-success-solid" : "bg-tone-danger-solid"}`}
                        />
                        {isActiveAccount ? "Ativo" : "Desativado"}
                      </span>
                    </td>

                    {isAdmin && (
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <select
                            aria-label={`Alterar papel de ${member.name}`}
                            value={roleCode}
                            onChange={(e) => onRoleChange(member, e.target.value)}
                            className="h-8 px-2 rounded-lg border border-border-subtle bg-bg-surface text-xs text-fg-primary cursor-pointer"
                          >
                            {ROLE_OPTIONS.map((opt) => (
                              <option key={opt.code} value={opt.code}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          <Button
                            variant="secondary"
                            className="h-8 px-2.5 text-[11px]"
                            onClick={() => onToggleActive(member)}
                          >
                            {isActiveAccount ? "Desativar" : "Reativar"}
                          </Button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="p-3.5 rounded-xl bg-bg-page border border-border-subtle text-xs text-fg-secondary leading-relaxed">
        Apenas o Administrador do Sistema{adminMember ? ` (${adminMember.name})` : ""} pode alterar
        papéis de acesso ou desativar contas.
      </div>
    </section>
  );
}
