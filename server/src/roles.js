// Role/module registry. Adding a future role (player, scout, ...) = adding an entry here
// plus enabling its modules. Routes check `requireModule`, never a hard-coded role.
export const MODULES = {
  dashboard: { roles: ['coach', 'student'] },
  teams: { roles: ['coach', 'student'] },
  planning: { roles: ['coach', 'student'] },
  sessions: { roles: ['coach', 'student'] },
  exercises: { roles: ['coach', 'student'] },
  physical: { roles: ['coach', 'student'] },
  load: { roles: ['coach', 'student'] },
  players: { roles: ['coach', 'student'] },
  video: { roles: ['coach', 'student'] },
  library: { roles: ['coach', 'student'] },
  learning: { roles: ['student'] },
};

export const SIGNUP_ROLES = ['coach', 'student'];

export function modulesFor(role) {
  return Object.entries(MODULES)
    .filter(([, m]) => m.roles.includes(role))
    .map(([k]) => k);
}

export function requireModule(mod) {
  return (req, res, next) => {
    if (!req.user || !MODULES[mod]?.roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'forbidden' });
    }
    next();
  };
}
