import { useEffect, useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { useAuth } from '../../auth/useAuth'

export function AdminLogin() {
  const navigate = useNavigate()
  const {
    user,
    isAdmin,
    isLoading,
    signIn,
  } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!isLoading && user && isAdmin) {
      navigate('/admin/dashboard', { replace: true })
    }
  }, [isAdmin, isLoading, navigate, user])

  if (!isLoading && user && isAdmin) {
    return <Navigate to="/admin/dashboard" replace />
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage('')
    setIsSubmitting(true)

    const result = await signIn(
      email.trim().toLocaleLowerCase('pt-BR'),
      password,
    )

    if (result.errorMessage) {
      setErrorMessage(result.errorMessage)
      setIsSubmitting(false)
    }
  }

  return (
    <main className="admin-login">
      <section className="admin-login__panel">
        <a className="admin-login__brand" href="/">
          <strong>Klayton</strong>
          <span>Representações</span>
        </a>

        <div className="admin-login__heading">
          <p className="eyebrow">Acesso restrito</p>
          <h1>Painel administrativo</h1>
          <p>
            Entre com o usuário autorizado para gerenciar o catálogo.
          </p>
        </div>

        <form className="admin-login__form" onSubmit={handleSubmit}>
          <div className="admin-field">
            <label htmlFor="admin-email">E-mail</label>
            <input
              id="admin-email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>

          <div className="admin-field">
            <label htmlFor="admin-password">Senha</label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              required
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>

          {errorMessage && (
            <p className="admin-login__error" role="alert">
              {errorMessage}
            </p>
          )}

          <button
            className="button button--primary admin-login__submit"
            type="submit"
            disabled={isSubmitting || isLoading}
          >
            {isSubmitting ? 'Entrando…' : 'Entrar'}
          </button>
        </form>

        <a className="admin-login__back" href="/">
          Voltar ao site
        </a>
      </section>
    </main>
  )
}
