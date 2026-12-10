export const SUBMENUS = [
  { id: 'produksi', label: 'Produksi' },
  { id: 'backorder', label: 'Back Order' },
];

// `id` is the factory key used by the pages and data APIs; `code` is the one stored in permissions.
export const FACTORIES = [
  { id: 'wotan', code: 'IPW' },
  { id: 'cirebon', code: 'IPC' },
];

export const PERMISSIONS = SUBMENUS.flatMap((submenu) => FACTORIES.map((factory) => `${submenu.id}:${factory.code}`));

export function allowedFactories(session, submenu) {
  return FACTORIES
    .filter(({ code }) => session?.isAdmin || session?.permissions?.includes(`${submenu}:${code}`))
    .map(({ id }) => id);
}

// The combined "all" view contains data from every factory, so it requires access to each of them.
export function canAccess(session, submenu, factory) {
  const allowed = allowedFactories(session, submenu);
  return factory === 'all' ? allowed.length === FACTORIES.length : allowed.includes(factory);
}

export function allowedSubmenus(session) {
  return SUBMENUS.map(({ id }) => id).filter((id) => allowedFactories(session, id).length > 0);
}

export function isValidPermissionList(value) {
  return Array.isArray(value) && value.every((permission) => PERMISSIONS.includes(permission));
}
