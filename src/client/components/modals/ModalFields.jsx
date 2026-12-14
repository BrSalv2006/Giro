import { AlertCircle, X } from "lucide-react";
import { cn } from "../../utils/cn.js";

export function ModalHeader({ titleId, title, subtitle, Icon, onClose }) {
  return (
    <div className="px-6 py-4 border-b border-border-subtle flex items-center justify-between bg-bg-surface">
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-brand-selection text-brand-action flex items-center justify-center">
          <Icon className="w-4 h-4" aria-hidden="true" />
        </div>
        <div>
          <h2 id={titleId} className="text-lg font-bold text-fg-primary leading-tight">
            {title}
          </h2>
          <p className="text-xs text-fg-secondary">{subtitle}</p>
        </div>
      </div>

      <button
        type="button"
        onClick={onClose}
        className="p-2 rounded-lg text-fg-secondary hover:text-fg-primary hover:bg-bg-page transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focusRing"
        aria-label="Fechar janela"
      >
        <X className="w-5 h-5" aria-hidden="true" />
      </button>
    </div>
  );
}

export function ModalFieldError({ message }) {
  if (!message) return null;
  return (
    <p className="mt-1 text-xs text-feedback-errorFg flex items-center gap-1">
      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
      <span>{message}</span>
    </p>
  );
}

export function ModalTextareaField({
  id,
  label,
  rows = 3,
  value,
  onChange,
  placeholder,
  className,
  error,
}) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold text-fg-primary mb-1.5 block">
        {label} <span className="text-feedback-errorFg">*</span>
      </label>
      <textarea
        id={id}
        rows={rows}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className={cn(
          "w-full rounded-lg border text-sm text-fg-primary bg-bg-surface transition-all",
          "focus:outline-none focus:ring-2 focus:ring-border-focusRing",
          className,
          error
            ? "border-feedback-errorBorder ring-1 ring-feedback-errorBorder"
            : "border-border-control hover:border-border-controlHover",
        )}
      />
      <ModalFieldError message={error} />
    </div>
  );
}

export function ModalTitleInput({ id, label, value, maxLength, onChange, placeholder, error }) {
  return (
    <>
      <div className="flex justify-between items-center mb-1.5">
        <label htmlFor={id} className="text-sm font-semibold text-fg-primary">
          {label} <span className="text-feedback-errorFg">*</span>
        </label>
        <span
          className={cn(
            "text-xs font-mono",
            value.length >= maxLength ? "text-feedback-errorFg font-bold" : "text-fg-secondary",
          )}
        >
          {value.length}/{maxLength}
        </span>
      </div>
      <input
        id={id}
        type="text"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className={cn(
          "w-full h-11 px-3.5 rounded-lg border text-sm text-fg-primary placeholder:text-fg-disabled bg-bg-surface transition-all",
          "focus:outline-none focus:ring-2 focus:ring-border-focusRing",
          error
            ? "border-feedback-errorBorder ring-1 ring-feedback-errorBorder"
            : "border-border-control hover:border-border-controlHover",
        )}
        autoFocus
      />
      <ModalFieldError message={error} />
    </>
  );
}
