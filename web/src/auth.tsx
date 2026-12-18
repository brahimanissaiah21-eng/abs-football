import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, hasToken, setToken, setUnauthorizedHandler, type User } from './api'
import { useI18n } from './i18n'

type Ctx = {
  user: User | null
  ready: boolean
  login: (email: string, password: string) => Promise<void>
  signup: (d: { email: string; password: string; full_name: string; role: 'coach' | 'student' }) => Promise<void>
  logout: () => void
  setUser: (u: User) => void
  can: (module: string) => boolean
}
const AuthCtx = createContext<Ctx>(null as never)

export function AuthProvider({ children }: { children: ReactNode }) {
  const { lang, setLang } = useI18n()
  const [user, setUserState] = useState<User | null>(null)
  const [ready, setReady] = useState(!hasToken())

  const logout = useCallback(() => { setToken(null); setUserState(null) }, [])
  useEffect(() => { setUnauthorizedHandler(logout) }, [logout])

  useEffect(() => {
    if (!hasToken()) return
    api<{ user: User }>('GET', '/api/me')
      .then((r) => { setUserState(r.user); setLang(r.user.lang) })
      .catch(() => {})
      .finally(() => setReady(true))
  }, [setLang])

  const setUser = useCallback((u: User) => { setUserState(u); setLang(u.lang) }, [setLang])
  const enter = (r: { token: string; user: User }) => { setToken(r.token); setUser(r.user) }

  const value = useMemo<Ctx>(() => ({
    user, ready, logout, setUser,
    login: async (email, password) => enter(await api('POST', '/api/auth/login', { email, password })),
    signup: async (d) => enter(await api('POST', '/api/auth/signup', { ...d, lang })),
    can: (m) => !!user?.modules.includes(m),
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [user, ready, logout, setUser, lang])

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}
export const useAuth = () => useContext(AuthCtx)
