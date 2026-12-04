import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Mail, Shield, CheckCircle2, Settings, Lock } from 'lucide-react'
import { Avatar, Button, TextField } from '../../components/common'
import { useAuth } from '../../context/AuthContext.jsx'
import { NAME_REGEX, NAME_ERROR } from '../auth/authValidation.js'

function splitFullName(fullName = '') {
	const parts = String(fullName).trim().split(/\s+/).filter(Boolean)
	if (parts.length <= 1) return { firstName: parts[0] || '', lastName: '' }
	return { firstName: parts[0], lastName: parts.slice(1).join(' ') }
}

export function ProfilePage() {
	const { currentUser, roleLabel, roleCode, permissions, updateProfile } = useAuth()
	const initial = currentUser?.firstName
		? { firstName: currentUser.firstName, lastName: currentUser.lastName || '' }
		: splitFullName(currentUser?.name)

	const [firstName, setFirstName] = useState(initial.firstName)
	const [lastName, setLastName] = useState(initial.lastName)
	const [saving, setSaving] = useState(false)
	const [error, setError] = useState('')
	const [success, setSuccess] = useState('')

	const handleSubmit = async (e) => {
		e?.preventDefault()
		const cleanFirstName = firstName.trim()
		const cleanLastName = lastName.trim()

		if (!cleanFirstName || !cleanLastName) {
			setError('Por favor indique o seu nome e apelido.')
			setSuccess('')
			return
		}
		if (!NAME_REGEX.test(cleanFirstName) || !NAME_REGEX.test(cleanLastName)) {
			setError(NAME_ERROR)
			setSuccess('')
			return
		}

		setError('')
		setSuccess('')
		setSaving(true)
		try {
			await updateProfile({ firstName: cleanFirstName, lastName: cleanLastName })
			setSuccess('Perfil atualizado com sucesso.')
		} catch (submitError) {
			setError(submitError.message || 'Não foi possível atualizar o perfil.')
		} finally {
			setSaving(false)
		}
	}

	return (
		<div className="max-w-4xl mx-auto space-y-6 pb-10">
			<div>
				<h1 className="text-2xl font-bold text-fg-primary tracking-tight">O Meu Perfil</h1>
				<p className="text-sm text-fg-secondary mt-1">
					Gerir os dados da sua conta pessoal e consultar as suas permissões no GIRO.
				</p>
			</div>

			{/* Cartão de Resumo da Conta */}
			<div className="bg-bg-surface rounded-2xl border border-border-subtle p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
				<div className="flex items-center gap-4">
					<Avatar name={currentUser?.name || 'Utilizador'} size={56} status="online" />
					<div>
						<h2 className="text-lg font-bold text-fg-primary">{currentUser?.name || 'Utilizador'}</h2>
						<div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-fg-secondary">
							<span className="inline-flex items-center gap-1">
								<Mail className="w-3.5 h-3.5" aria-hidden="true" />
								{currentUser?.email}
							</span>
							<span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium bg-brand-selection text-brand-action">
								<Shield className="w-3 h-3" aria-hidden="true" />
								{roleLabel} ({roleCode})
							</span>
							<span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium bg-[#DCFCE7] text-[#166534] dark:bg-[#123823] dark:text-[#86EFAC]">
								<CheckCircle2 className="w-3 h-3" aria-hidden="true" />
								Conta ativa
							</span>
						</div>
					</div>
				</div>

				{permissions?.canManageUsers && (
					<Link
						to="/definicoes"
						className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium border border-border-subtle bg-bg-page hover:bg-bg-disabled-emphasis text-fg-primary transition-colors self-start sm:self-center"
					>
						<Settings className="w-4 h-4 text-fg-secondary" aria-hidden="true" />
						<span>Definições da Equipa</span>
					</Link>
				)}
			</div>

			{/* Formulário de Dados Pessoais */}
			<form onSubmit={handleSubmit} className="bg-bg-surface rounded-2xl border border-border-subtle p-6 shadow-xs space-y-5" noValidate>
				<div>
					<h3 className="text-base font-bold text-fg-primary">Dados Pessoais</h3>
					<p className="text-xs text-fg-secondary mt-0.5">
						O nome e apelido são sincronizados diretamente com a sua conta Supabase Auth.
					</p>
				</div>

				{error && (
					<div role="alert" className="p-3 rounded-lg bg-feedback-errorBg text-feedback-errorFg text-xs font-medium border border-feedback-errorBorder">
						{error}
					</div>
				)}
				{success && (
					<div role="status" className="p-3 rounded-lg bg-[#DCFCE7] text-[#166534] dark:bg-[#123823] dark:text-[#86EFAC] text-xs font-medium border border-[#BBF7D0] dark:border-[#22C55E]/40">
						{success}
					</div>
				)}

				<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
					<TextField
						label="Nome"
						value={firstName}
						onChange={(e) => setFirstName(e.target.value)}
						placeholder="Ex: Ana"
						required
					/>
					<TextField
						label="Apelido"
						value={lastName}
						onChange={(e) => setLastName(e.target.value)}
						placeholder="Ex: Silva"
						required
					/>
				</div>

				<TextField
					label="E-mail"
					type="email"
					value={currentUser?.email || ''}
					disabled
					helperText="O endereço de e-mail é gerido pela autenticação Supabase."
				/>

				<div className="flex justify-end">
					<Button type="submit" variant="primary" isLoading={saving} disabled={saving}>
						Guardar alterações
					</Button>
				</div>
			</form>

			{/* Segurança da Conta */}
			<div className="bg-bg-surface rounded-2xl border border-border-subtle p-6 shadow-xs flex items-start gap-4">
				<div className="w-10 h-10 rounded-xl bg-bg-page border border-border-subtle flex items-center justify-center shrink-0">
					<Lock className="w-5 h-5 text-fg-secondary" aria-hidden="true" />
				</div>
				<div>
					<h3 className="text-base font-bold text-fg-primary">Segurança da Conta</h3>
					<p className="text-xs text-fg-secondary mt-1">
						Sessão protegida por cookies <code className="font-mono">httpOnly</code> via Supabase Auth. A configuração de Autenticação Multifator (MFA) e Passkeys ficará disponível aqui.
					</p>
				</div>
			</div>
		</div>
	)
}

export default ProfilePage
