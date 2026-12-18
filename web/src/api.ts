export type User = {
  id: number; email: string; role: 'coach' | 'student'; full_name: string; lang: 'ar' | 'en' | 'fr'
  phone: string | null; country: string | null; city: string | null; birth_date: string | null
  license: string | null; experience_years: number | null; club: string | null; specialty: string | null
  bio: string | null; avatar: string | null; modules: string[]
}
export type Team = { id: number; name: string; category: string | null; season: string | null; notes: string | null }
export type Player = {
  id: number; team_id: number; full_name: string; number: number | null; position: string | null
  birth_date: string | null; height_cm: number | null; weight_kg: number | null; foot: string | null; notes: string | null
}
export type Exercise = {
  id: number; title: string; category: string | null; objective: string | null; duration_min: number | null
  players_min: number | null; players_max: number | null; intensity: string | null; description: string | null; tags: string | null
}
export type SessionRow = {
  id: number; team_id: number; title: string; date: string; start_time: string | null; duration_min: number | null
  type: string | null; objective: string | null; notes: string | null; status: 'planned' | 'done' | 'cancelled'
  team_name?: string
}
export type SessionFull = SessionRow & {
  exercises: { id: number; exercise_id: number; position: number; duration_min: number | null; notes: string | null; title: string; category: string | null }[]
  attendance: { player_id: number; status: string }[]
  load: { player_id: number; rpe: number; minutes: number; load: number }[]
}
export type PlayerLoad = {
  player_id: number; full_name: string; number: number | null; position: string | null
  acute: number; chronic: number; acwr: number | null; monotony: number | null; strain: number | null
  has_data: boolean; history_days: number; flag: 'high' | 'low' | null
}

export class ApiError extends Error {
  status: number
  code: string
  constructor(status: number, code: string) { super(code); this.status = status; this.code = code }
}

let token: string | null = null
try { token = localStorage.getItem('abs_token') } catch { /* ignore */ }
export const setToken = (t: string | null) => {
  token = t
  try { t ? localStorage.setItem('abs_token', t) : localStorage.removeItem('abs_token') } catch { /* ignore */ }
}
export const hasToken = () => !!token
let onUnauthorized: () => void = () => {}
export const setUnauthorizedHandler = (f: () => void) => { onUnauthorized = f }

export async function api<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, {
      method,
      headers: { ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'network')
  }
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    if (res.status === 401 && data?.error === 'unauthorized') onUnauthorized()
    throw new ApiError(res.status, data?.error || 'generic')
  }
  return data as T
}

export async function uploadAvatar(file: File): Promise<User> {
  const fd = new FormData()
  fd.append('avatar', file)
  const res = await fetch('/api/me/avatar', { method: 'POST', headers: token ? { authorization: `Bearer ${token}` } : {}, body: fd })
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(res.status, data?.error || 'generic')
  return data.user
}
