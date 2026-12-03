import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button, TextField, Checkbox, ShieldCheckIcon } from '../../components/common'
import { useAuth } from '../../context/AuthContext.jsx'
import { AuthShell } from './AuthShell.jsx'

function useSafeAuth() {
  try {
    return useAuth()
  } catch {
    return { login: async () => {}, currentUser: null }
  }
}

export function LoginPage() {
  const navigate = useNavigate()
  const { login } = useSafeAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e?.preventDefault()
    if (!email || !email.includes('@')) {
      setError('Por favor introduza um endereço de e-mail válido.')
      return
    }
    if (!password) {
      setError('Por favor introduza a sua palavra-passe.')
      return
    }

    setError('')
    setLoading(true)
    try {
      await login(email, password)
      setLoading(false)
      navigate('/')
    } catch (submitError) {
      setLoading(false)
      setError(submitError.message)
    }
  }

  return (
    <AuthShell
      ariaLabelledBy="login-title"
      heroSubtitle="Ideias, pessoas e projetos no mesmo lugar. Entre e continue de onde parou."
      headerRight={
        <>
          <span className="hidden sm:inline text-sm text-fg-secondary">Ainda não tem uma conta?</span>
          <Button
            variant="tertiary"
            className="h-9 px-4 text-sm font-medium hover:bg-white/80 active:bg-white"
            onClick={() => navigate('/register')}
          >
            Criar conta
          </Button>
        </>
      }
    >
      <div className="space-y-1.5">
        <p className="text-xs font-bold tracking-wider text-brand-action uppercase">BEM-VINDO DE VOLTA</p>
        <h1 id="login-title" className="text-2xl sm:text-3xl font-bold text-fg-primary tracking-tight">
          Que bom tê-lo aqui.
        </h1>
        <p className="text-sm text-fg-secondary">Entre na sua conta para aceder ao seu espaço.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        {error && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-feedback-errorBg text-feedback-errorFg text-xs font-medium border border-feedback-errorBorder"
          >
            {error}
          </div>
        )}

        <TextField
          label="E-mail"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Ex: utilizador@empresa.com"
          required
          autoComplete="email"
          className="bg-bg-surface"
        />

        <TextField
          label="Palavra-passe"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Ex: ••••••••"
          required
          autoComplete="current-password"
          className="bg-bg-surface"
        />

        <div className="flex items-center justify-between pt-0.5">
          <Checkbox
            label="Lembrar-me"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
          />
          <Link
            to="/recuperar-senha"
            className="text-sm font-medium text-brand-action hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focusRing rounded"
          >
            Recuperar palavra-passe
          </Link>
        </div>

        <Button type="submit" variant="primary" loading={loading} className="w-full h-11 text-base font-semibold shadow-xs">
          Entrar
        </Button>
      </form>

      <div className="space-y-2.5 pt-1">
        <div className="h-px bg-border-subtle w-full" aria-hidden="true" />
        <div className="flex items-center justify-center gap-2 text-xs text-fg-secondary">
          <ShieldCheckIcon size={14} className="text-[#16A34A] shrink-0" />
          <span>Os seus dados protegidos, sempre. Encriptação ponta a ponta.</span>
        </div>
      </div>
    </AuthShell>
  )
}

export default LoginPage
