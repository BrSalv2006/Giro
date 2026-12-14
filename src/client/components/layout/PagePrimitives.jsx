import { Calendar } from "lucide-react";
import { Button, PlusIcon } from "../common";

export function WorkspaceBreadcrumb({ projectName, teamName }) {
  return (
    <div className="flex items-center gap-2 text-xs text-fg-secondary mb-1">
      <span>{projectName || "Plataforma de Produto"}</span>
      <span>/</span>
      <span className="font-medium text-fg-primary">{teamName || "Equipa Principal"}</span>
    </div>
  );
}

export function NoticeBanner({ message, onDismiss }) {
  if (!message) return null;
  return (
    <div className="p-3 bg-[#DCFCE7] dark:bg-[#123823] border border-[#22C55E]/50 text-[#166534] dark:text-[#86EFAC] rounded-lg text-xs font-semibold flex items-center justify-between">
      <span>{message}</span>
      <button onClick={onDismiss} className="underline hover:font-bold cursor-pointer">
        Dispensar
      </button>
    </div>
  );
}

export function CreateSprintAction({ canManage, onOpen }) {
  if (!canManage) return null;
  return (
    <Button variant="secondary" icon={<Calendar className="w-4 h-4" />} onClick={onOpen}>
      Criar sprint
    </Button>
  );
}

export function CreateStoryAction({ onOpen }) {
  return (
    <Button variant="primary" icon={<PlusIcon size={16} />} onClick={onOpen}>
      Criar user story
    </Button>
  );
}

export function NewPedidoHeader({ title, description, onNewPedido }) {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border-subtle pb-5">
      <div>
        <h1 className="text-2xl lg:text-3xl font-bold text-fg-primary tracking-tight">{title}</h1>
        <p className="text-sm text-fg-secondary mt-1 max-w-2xl">{description}</p>
      </div>

      <Button variant="primary" icon={<PlusIcon size={16} />} onClick={onNewPedido}>
        Novo pedido
      </Button>
    </div>
  );
}

export function DataTableShell({ columns, footer, children }) {
  return (
    <div className="bg-bg-surface border border-border-subtle rounded-xl shadow-xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="bg-bg-page/70 border-b border-border-subtle text-fg-secondary uppercase tracking-wider font-semibold">
              {columns.map((col) => (
                <th key={col.label} className={col.className || "py-3 px-3"}>
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          {children}
        </table>
      </div>
      {footer}
    </div>
  );
}
