import { ROLE_PERMISSIONS } from "../../../context/AuthContext.jsx";

const PERMISSION_ROWS = [
  { key: "canCreatePedidos", label: "Criar pedidos de funcionalidade" },
  { key: "canVote", label: "Votar em pedidos (1 voto por utilizador)" },
  { key: "canManageBacklog", label: "Priorizar e aprovar Backlog" },
  { key: "canManageSprintLifecycle", label: "Criar, editar e concluir Sprints" },
  { key: "canManageSprint", label: "Mover tarefas no Sprint Kanban" },
  { key: "canEditSettings", label: "Alterar definições da equipa" },
  { key: "canManageUsers", label: "Gerir contas e permissões" },
  { key: "canViewTraceability", label: "Consultar Matriz de Rastreabilidade" },
];

const ROLE_COLUMNS = ["ADMIN", "PRODUCT_OWNER", "SCRUM_MASTER", "DEVELOPER", "CLIENT"];

// Separador da matriz de permissões por papel RBAC
export function PermissionsTab() {
  return (
    <section className="p-6 rounded-2xl bg-bg-surface border border-border-subtle shadow-xs space-y-5">
      <div>
        <h2 className="text-xl font-bold text-fg-primary">Matriz de Controlo de Acessos</h2>
        <p className="text-xs text-fg-secondary mt-1">
          Direitos de visualização, edição e gestão para os 5 papéis definidos na plataforma.
        </p>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border-subtle">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-bg-page border-b border-border-subtle text-[11px] font-bold text-fg-secondary uppercase tracking-wider">
              <th className="py-3 px-4">Capacidade / Privilégio</th>
              <th className="py-3 px-3 text-center">Administrador</th>
              <th className="py-3 px-3 text-center">Product Owner</th>
              <th className="py-3 px-3 text-center">Scrum Master</th>
              <th className="py-3 px-3 text-center">Programador</th>
              <th className="py-3 px-3 text-center">Cliente Final</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {PERMISSION_ROWS.map((priv) => (
              <tr key={priv.key} className="hover:bg-bg-page/40 transition-colors">
                <td className="py-3 px-4 font-medium text-fg-primary">{priv.label}</td>
                {ROLE_COLUMNS.map((rKey) => (
                  <td key={rKey} className="py-3 px-3 text-center">
                    {ROLE_PERMISSIONS[rKey][priv.key] ? (
                      <span className="text-tone-success-fg font-bold">✓</span>
                    ) : (
                      <span className="text-fg-disabled">✕</span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
