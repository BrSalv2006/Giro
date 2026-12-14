import { useState } from "react";
import { Link } from "react-router-dom";
import { BrandLogo, Button, CheckIcon, SparklesIcon } from "../../components/common";
import heroImg from "../../assets/hero.png";

export function useAuthFormState() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);
  return { loading, setLoading, error, setError, isSuccess, setIsSuccess };
}

export function AuthHeaderLoginLink({ onLogin, showHint = true }) {
  return (
    <>
      {showHint && (
        <span className="hidden sm:inline text-sm text-fg-secondary">Já tem uma conta?</span>
      )}
      <Button
        variant="tertiary"
        className="h-9 px-4 text-sm font-medium hover:bg-white/80 active:bg-white"
        onClick={onLogin}
      >
        Entrar
      </Button>
    </>
  );
}

export function AuthErrorAlert({ error }) {
  if (!error) return null;
  return (
    <div
      role="alert"
      className="p-3 rounded-lg bg-feedback-errorBg text-feedback-errorFg text-xs font-medium border border-feedback-errorBorder"
    >
      {error}
    </div>
  );
}

export function AuthSuccessCard({ title, children, actions }) {
  return (
    <div className="p-6 rounded-2xl bg-bg-surface border border-[#BBF7D0] dark:border-[#22C55E]/40 shadow-sm space-y-4 text-center animate-in fade-in zoom-in-95 duration-200">
      <div className="w-14 h-14 rounded-full bg-[#DCFCE7] text-[#166534] mx-auto flex items-center justify-center">
        <CheckIcon size={28} className="text-[#16A34A]" />
      </div>
      <div className="space-y-1.5">
        <h2 className="text-xl font-bold text-fg-primary">{title}</h2>
        {children}
      </div>
      {actions}
    </div>
  );
}

/**
 * Shared responsive split-layout shell for authentication pages.
 * Adapts hero height to viewport (100dvh) so 100% zoom fits without scrollbars.
 */
export function AuthShell({ headerRight, heroSubtitle, ariaLabelledBy, children }) {
  return (
    <div className="min-h-dvh bg-bg-page flex flex-col justify-between px-4 py-3 sm:px-6 sm:py-4 lg:px-8 select-none">
      <header className="max-w-[1344px] w-full mx-auto flex items-center justify-between py-1">
        <Link
          to="/"
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focusRing rounded-lg"
        >
          <BrandLogo layout="compact" size="md" />
        </Link>
        <div className="flex items-center gap-3">{headerRight}</div>
      </header>

      <main className="max-w-[1344px] w-full mx-auto my-auto py-2 sm:py-3 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-center">
        <section
          aria-label="Espaço de inspiração"
          className="hidden lg:flex lg:col-span-7 h-[clamp(380px,calc(100dvh-132px),600px)] rounded-[28px] overflow-hidden relative shadow-lg flex-col justify-between p-8 xl:p-10 bg-cover bg-center border border-border-subtle/50"
          style={{ backgroundImage: `url(${heroImg})`, backgroundColor: "#20252B" }}
        >
          <div
            className="absolute inset-0 bg-gradient-to-b from-black/25 via-black/10 to-black/85 pointer-events-none"
            aria-hidden="true"
          />

          <div className="relative z-10 self-start inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/95 backdrop-blur-xs text-fg-primary shadow-xs border border-white/40">
            <SparklesIcon size={15} className="text-brand-action" />
            <span className="text-xs font-medium tracking-tight">
              Mais espaço para o que importa
            </span>
          </div>

          <div className="relative z-10 space-y-3 max-w-xl text-white">
            <h2 className="text-3xl xl:text-[46px] font-medium leading-[1.1] tracking-tight text-white">
              O seu dia, em boa companhia.
            </h2>
            <p className="text-sm xl:text-base text-white/90 leading-relaxed max-w-[450px]">
              {heroSubtitle}
            </p>
            <div className="flex items-center gap-1.5 pt-2" aria-hidden="true">
              <span className="w-8 h-1 rounded-full bg-white transition-all" />
              <span className="w-2 h-1 rounded-full bg-white/40" />
              <span className="w-2 h-1 rounded-full bg-white/40" />
            </div>
          </div>
        </section>

        <section
          aria-labelledby={ariaLabelledBy}
          className="lg:col-span-5 max-w-[440px] w-full mx-auto flex flex-col justify-center space-y-4 bg-bg-surface sm:bg-transparent p-5 sm:p-0 rounded-2xl sm:rounded-none shadow-sm sm:shadow-none border border-border-subtle sm:border-0"
        >
          {children}
        </section>
      </main>

      <footer className="max-w-[1344px] w-full mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 py-2 border-t border-border-subtle/60 text-xs text-fg-secondary">
        <p>© 2026 Giro. Feito para conectar.</p>
        <div className="flex items-center gap-6">
          <Link to="#" className="hover:text-fg-primary transition-colors">
            Privacidade
          </Link>
          <Link to="#" className="hover:text-fg-primary transition-colors">
            Precisa de ajuda?
          </Link>
        </div>
      </footer>
    </div>
  );
}
