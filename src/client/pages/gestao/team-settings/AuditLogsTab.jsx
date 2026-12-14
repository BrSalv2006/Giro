import { TextField } from "../../../components/common";
import { getRoleLabel } from "../../../context/AuthContext.jsx";

// Separador de logs cronológicos de auditoria
export function AuditLogsTab({ isClient, logSearch, setLogSearch, filteredLogs }) {
  return (
    <section className="p-6 rounded-2xl bg-bg-surface border border-border-subtle shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border-subtle pb-4">
        <div>
          <h2 className="text-xl font-bold text-fg-primary">Registos de Auditoria</h2>
          <p className="text-xs text-fg-secondary mt-0.5">
            Histórico cronológico de criações, alterações de estado, priorização assistida, sprints
            e permissões.
          </p>
        </div>

        {!isClient && (
          <div className="w-full sm:w-64">
            <TextField
              placeholder="Filtrar por ação, recurso ou utilizador..."
              value={logSearch}
              onChange={(e) => setLogSearch(e.target.value)}
            />
          </div>
        )}
      </div>

      {isClient ? (
        <div className="p-6 rounded-xl bg-tone-danger-bg/40 border border-tone-danger-border text-xs text-tone-danger-fg font-medium">
          Acesso restrito: o perfil <strong>Cliente Final</strong> não tem autorização para
          consultar logs internos de auditoria.
        </div>
      ) : filteredLogs.length === 0 ? (
        <div className="p-8 rounded-xl bg-bg-page border border-border-subtle text-center text-xs text-fg-secondary">
          Nenhum registo de auditoria encontrado.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border-subtle">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-bg-page border-b border-border-subtle text-[11px] font-bold text-fg-secondary uppercase tracking-wider">
                <th className="py-3 px-4">Data / Hora</th>
                <th className="py-3 px-4">Utilizador</th>
                <th className="py-3 px-4">Ação</th>
                <th className="py-3 px-4">Recurso</th>
                <th className="py-3 px-4">Detalhes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {filteredLogs.map((entry) => (
                <tr key={entry.id} className="hover:bg-bg-page/40 transition-colors">
                  <td className="py-3 px-4 font-mono text-[11px] text-fg-secondary whitespace-nowrap">
                    {new Date(entry.timestamp).toLocaleString("pt-PT")}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-fg-primary">{entry.userName}</div>
                    {entry.userRole && (
                      <div className="text-[11px] text-fg-secondary">
                        {getRoleLabel(entry.userRole)}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded bg-brand-selection text-brand-action font-mono font-semibold text-[11px]">
                      {entry.action}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-fg-primary">
                    {entry.resource}
                  </td>
                  <td className="py-3 px-4 text-[11px] text-fg-secondary max-w-xs truncate">
                    {entry.details ? JSON.stringify(entry.details) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
