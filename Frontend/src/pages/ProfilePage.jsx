import { useState } from 'react'
import { Avatar } from '../components/common/Avatar.jsx'
import { Button } from '../components/common/Button.jsx'
import { TextField } from '../components/common/TextField.jsx'
import { useAuth } from '../context/AuthContext.jsx'

export function ProfilePage() {
  const { currentUser, roleLabel, updateProfile, logout } = useAuth()
  const [name, setName] = useState(currentUser?.name || '')
  const [email, setEmail] = useState(currentUser?.email || '')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = async (event) => {
    event.preventDefault()
    setMessage('')
    setError('')

    if (!name.trim()) {
      setError('Indique o seu nome completo.')
      return
    }
    if (!email.includes('@')) {
      setError('Indique um e-mail válido.')
      return
    }

    setLoading(true)
    try {
      await updateProfile({ name: name.trim(), email: email.trim() })
      setMessage('Os dados do perfil foram atualizados.')
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="p-6 lg:p-8 max-w-[980px] mx-auto w-full">
      <header className="mb-6">
        <p className="text-xs font-bold tracking-wider text-brand-action uppercase">
          Conta
        </p>
        <h1 className="text-2xl font-bold text-fg-primary">O meu perfil</h1>
        <p className="mt-1 text-sm text-fg-secondary">
          Consulte e atualize os dados associados à sua conta.
        </p>
      </header>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-4 bg-bg-surface border border-border-subtle rounded-2xl p-6 text-center">
          <Avatar
            name={name || currentUser?.name || 'Utilizador'}
            size={96}
            status="online"
            className="mx-auto"
          />
          <h2 className="mt-4 text-lg font-bold text-fg-primary">
            {name || currentUser?.name || 'Utilizador'}
          </h2>
          <p className="mt-1 text-sm text-fg-secondary">{roleLabel}</p>
          <div className="mt-4 pt-4 border-t border-border-subtle">
            <p className="text-[11px] font-bold tracking-wider text-fg-secondary uppercase">
              Identificador
            </p>
            <p className="mt-1 text-xs text-fg-secondary break-all">
              {currentUser?.id || '—'}
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            className="w-full mt-5"
            onClick={logout}
          >
            Terminar sessão
          </Button>
        </aside>

        <div className="lg:col-span-8 bg-bg-surface border border-border-subtle rounded-2xl p-6">
          <h2 className="text-base font-bold text-fg-primary">
            Dados pessoais
          </h2>

          {message && (
            <div role="status" className="mt-4 p-3 rounded-lg bg-[#DCFCE7] text-[#166534] text-sm">
              {message}
            </div>
          )}
          {error && (
            <div role="alert" className="mt-4 p-3 rounded-lg bg-feedback-errorBg text-feedback-errorFg text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <TextField
              label="Nome completo"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoComplete="name"
              required
            />
            <TextField
              label="E-mail"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
            />
            <div>
              <label className="block text-sm font-medium text-fg-primary mb-1.5">
                Perfil
              </label>
              <input
                value={roleLabel}
                readOnly
                className="w-full h-11 rounded-lg px-3.5 text-sm bg-bg-disabled border border-border-disabled text-fg-secondary"
              />
              <p className="mt-1.5 text-xs text-fg-secondary">
                O perfil é atribuído pela administração da plataforma.
              </p>
            </div>
            <div className="pt-2 flex justify-end">
              <Button type="submit" variant="primary" loading={loading}>
                Guardar alterações
              </Button>
            </div>
          </form>
        </div>
      </section>
    </main>
  )
}

export default ProfilePage
