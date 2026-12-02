import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BrandLogo } from '../components/common/BrandLogo.jsx'
import { Button } from '../components/common/Button.jsx'
import { TextField } from '../components/common/TextField.jsx'
import { useAuth } from '../context/AuthContext.jsx'

export function InstancePage() {
  const navigate = useNavigate()
  const { currentUser, roleLabel, createInstance, requestInstanceJoin, lookupInstance, logout } = useAuth()
  const [mode, setMode] = useState('choose')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState('')
  const [error, setError] = useState('')
  const [tenants, setTenants] = useState([])
  const [tenant, setTenant] = useState(null)
  const [lookingUp, setLookingUp] = useState(false)

  const handleLookup = async () => {
    setError('')
    setTenants([])
    setTenant(null)
    if (companyName.trim().length < 2) {
      setError('Indique pelo menos duas letras do nome da empresa.')
      return
    }
    setLookingUp(true)
    try {
      const found = await lookupInstance(companyName.trim())
      setTenants(found)
      if (found.length === 1) setTenant(found[0])
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setLookingUp(false)
    }
  }

  const handleCreate = async (event) => {
    event.preventDefault()
    setError('')
    if (!name.trim()) {
      setError('Indique o nome da empresa.')
      return
    }
    setLoading(true)
    try {
      await createInstance({ name: name.trim(), description: description.trim() })
      navigate('/')
    } catch (submitError) {
      if (submitError.status === 401) {
        logout()
        navigate('/login')
        return
      }
      setError(submitError.message)
    } finally {
      setLoading(false)
    }
  }

  const handleJoin = async (event) => {
    event.preventDefault()
    setError('')
    if (!tenant) {
      setError('Pesquise primeiro o nome da empresa e selecione o tenant.')
      return
    }
    setLoading(true)
    try {
      await requestInstanceJoin(tenant.id)
      setSuccess('Pedido enviado. Aguarde aprovação do administrador da instância.')
      setCompanyName('')
      setTenants([])
      setTenant(null)
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-bg-page p-4 sm:p-8 flex items-center justify-center">
      <section className="w-full max-w-[720px] bg-bg-surface border border-border-subtle rounded-2xl shadow-sm p-6 sm:p-8">
        <BrandLogo layout="compact" size="md" />
        <div className="mt-6">
          <p className="text-xs font-bold tracking-wider text-brand-action uppercase">Instância</p>
          <h1 className="mt-1 text-2xl font-bold text-fg-primary">Entre no seu espaço de trabalho</h1>
          <p className="mt-2 text-sm text-fg-secondary">
            {currentUser?.name || 'Utilizador'} · Perfil global: {roleLabel}
          </p>
        </div>

        {error && (
          <div role="alert" className="mt-5 p-3 rounded-lg bg-feedback-errorBg text-feedback-errorFg text-sm">
            {error}
          </div>
        )}

        {success && (
          <div role="status" className="mt-5 p-3 rounded-lg bg-[#DCFCE7] text-[#166534] text-sm">
            {success}
          </div>
        )}

        {mode === 'choose' && (
          <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setMode('join')}
              className="p-5 text-left rounded-xl border border-border-subtle bg-bg-page hover:border-brand-primary transition-colors"
            >
              <h2 className="font-bold text-fg-primary">Pedir acesso a uma instância</h2>
              <p className="mt-2 text-sm text-fg-secondary">Introduza o código e aguarde a aprovação de um administrador.</p>
            </button>
            <button
              type="button"
              onClick={() => setMode('create')}
              className="p-5 text-left rounded-xl border border-border-subtle bg-bg-page hover:border-brand-primary transition-colors"
            >
              <h2 className="font-bold text-fg-primary">Criar uma nova instância</h2>
              <p className="mt-2 text-sm text-fg-secondary">Será administrador da instância que criar.</p>
            </button>
          </div>
        )}

        {mode === 'join' && (
          <form onSubmit={handleJoin} className="mt-7 space-y-4">
            <TextField
              label="Nome da empresa"
              value={companyName}
              onChange={(event) => {
                setCompanyName(event.target.value)
                setTenants([])
                setTenant(null)
              }}
              placeholder="Ex: Acme Tecnologia"
              required
              autoComplete="off"
            />
            <Button
              type="button"
              variant="secondary"
              loading={lookingUp}
              onClick={handleLookup}
              className="w-full"
            >
              Procurar tenant
            </Button>
            {tenant && (
              <div className="p-4 rounded-lg border border-brand-primary/30 bg-brand-selection">
                <p className="text-xs font-bold tracking-wider text-brand-action uppercase">Tenant encontrado</p>
                <p className="mt-1 font-bold text-fg-primary">{tenant.nome}</p>
                {tenant.descricao && <p className="mt-1 text-sm text-fg-secondary">{tenant.descricao}</p>}
              </div>
            )}
            {tenants.length > 1 && (
              <div className="space-y-2">
                {tenants.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    onClick={() => setTenant(item)}
                    className="w-full p-3 text-left rounded-lg border border-border-subtle bg-bg-surface hover:border-brand-primary"
                  >
                    <p className="text-sm font-bold text-fg-primary">{item.nome}</p>
                    {item.descricao && <p className="mt-1 text-xs text-fg-secondary">{item.descricao}</p>}
                  </button>
                ))}
              </div>
            )}
            <div className="flex gap-3">
              <Button type="button" variant="secondary" onClick={() => setMode('choose')}>
                Voltar
              </Button>
              <Button type="submit" variant="primary" loading={loading}>
                Enviar pedido
              </Button>
            </div>
          </form>
        )}

        {mode === 'create' && (
          <form onSubmit={handleCreate} className="mt-7 space-y-4">
            <TextField
              label="Nome da empresa"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ex: Produto Giro"
              required
            />
            <TextField
              label="Descrição"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Descreva brevemente o espaço"
            />
            <p className="text-xs text-fg-secondary">
              Como criador, esta conta será Administrador da nova instância.
            </p>
            <div className="flex gap-3">
              <Button type="button" variant="secondary" onClick={() => setMode('choose')}>
                Voltar
              </Button>
              <Button type="submit" variant="primary" loading={loading}>
                Criar instância
              </Button>
            </div>
          </form>
        )}
      </section>
    </main>
  )
}

export default InstancePage
