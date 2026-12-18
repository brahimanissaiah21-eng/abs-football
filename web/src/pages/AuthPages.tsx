import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth'
import { useI18n } from '../i18n'
import { Button, errMsg, Field, LangSwitch, Logo } from '../ui'

function Frame({ children }: { children: React.ReactNode }) {
  const { t } = useI18n()
  return (
    <div className="auth">
      <div className="auth-card">
        <div className="auth-top">
          <div className="auth-brand" style={{ margin: 0 }}>
            <Logo />
            <div><b>{t('appName')}</b><span>{t('tagline')}</span></div>
          </div>
          <LangSwitch />
        </div>
        {children}
      </div>
    </div>
  )
}

export function Login() {
  const { t } = useI18n()
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setErr('')
    try { await login(email.trim(), password) } catch (x) { setErr(errMsg(t, x)) } finally { setBusy(false) }
  }
  return (
    <Frame>
      <h1 style={{ marginBottom: '1rem' }}>{t('login')}</h1>
      <form onSubmit={submit} noValidate>
        {err && <div className="form-error" role="alert">{err}</div>}
        <Field label={t('email')}><input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" /></Field>
        <Field label={t('password')}><input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} dir="ltr" /></Field>
        <Button type="submit" busy={busy} disabled={!email || !password} style={{ width: '100%' }}>{t('login')}</Button>
      </form>
      <p className="auth-foot">{t('noAccount')} <Link to="/signup">{t('signup')}</Link></p>
    </Frame>
  )
}

export function Signup() {
  const { t } = useI18n()
  const { signup } = useAuth()
  const [role, setRole] = useState<'coach' | 'student'>('coach')
  const [f, setF] = useState({ full_name: '', email: '', password: '', confirm: '' })
  const [errs, setErrs] = useState<Record<string, string>>({})
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const v: Record<string, string> = {}
    if (f.full_name.trim().length < 2) v.full_name = t('required')
    if (!/^\S+@\S+\.\S+$/.test(f.email)) v.email = t('invalidEmail')
    if (f.password.length < 8) v.password = t('minPass')
    if (f.confirm !== f.password) v.confirm = t('passMismatch')
    setErrs(v)
    if (Object.keys(v).length) return
    setBusy(true); setErr('')
    try { await signup({ email: f.email.trim(), password: f.password, full_name: f.full_name.trim(), role }) }
    catch (x) { setErr(errMsg(t, x)) } finally { setBusy(false) }
  }

  return (
    <Frame>
      <h1 style={{ marginBottom: '1rem' }}>{t('signup')}</h1>
      <form onSubmit={submit} noValidate>
        {err && <div className="form-error" role="alert">{err}</div>}
        <div className="field-label" style={{ marginBottom: '.4rem' }}>{t('accountType')}</div>
        <div className="role-pick" role="radiogroup" aria-label={t('accountType')}>
          {(['coach', 'student'] as const).map((r) => (
            <button key={r} type="button" role="radio" aria-checked={role === r} className={`role ${role === r ? 'on' : ''}`} onClick={() => setRole(r)}>
              <b>{t(r)}</b><small>{t(`${r}Desc`)}</small>
            </button>
          ))}
        </div>
        <Field label={t('fullName')} error={errs.full_name}><input autoComplete="name" value={f.full_name} onChange={set('full_name')} /></Field>
        <Field label={t('email')} error={errs.email}><input type="email" autoComplete="email" value={f.email} onChange={set('email')} dir="ltr" /></Field>
        <div className="grid2">
          <Field label={t('password')} error={errs.password}><input type="password" autoComplete="new-password" value={f.password} onChange={set('password')} dir="ltr" /></Field>
          <Field label={t('confirmPassword')} error={errs.confirm}><input type="password" autoComplete="new-password" value={f.confirm} onChange={set('confirm')} dir="ltr" /></Field>
        </div>
        <Button type="submit" busy={busy} style={{ width: '100%' }}>{t('signup')}</Button>
      </form>
      <p className="auth-foot">{t('haveAccount')} <Link to="/login">{t('login')}</Link></p>
      <p className="auth-note">{t('comingRoles')}</p>
    </Frame>
  )
}
