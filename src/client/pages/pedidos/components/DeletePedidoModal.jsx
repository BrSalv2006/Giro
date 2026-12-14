import { Button } from "../../../components/common";

export function DeletePedidoModal({ pedido, onCancel, onConfirm }) {
  if (!pedido) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-pedido-title"
    >
      <div className="max-w-md w-full bg-bg-surface rounded-2xl border border-border-subtle p-6 shadow-xl space-y-4">
        <h2 id="delete-pedido-title" className="text-base font-bold text-fg-primary">
          Confirmar eliminação de pedido
        </h2>
        <p className="text-xs text-fg-secondary leading-relaxed">
          Tem a certeza que pretende eliminar o pedido <strong>{pedido.id}</strong> («{pedido.title}
          »)? Esta ação ficará registada em auditoria (RNF-USA-03).
        </p>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" className="h-9 px-4 text-xs" onClick={onCancel}>
            Cancelar
          </Button>
          <Button variant="primary" className="h-9 px-4 text-xs" onClick={onConfirm}>
            Eliminar pedido
          </Button>
        </div>
      </div>
    </div>
  );
}
