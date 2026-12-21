import type { ICONS } from '../icons';

export type NavItem = { label: string; href: string; icon: keyof typeof ICONS };

export const NAV: NavItem[] = [
  { label: 'Home', href: '/', icon: 'home' },
  { label: 'Processes', href: '/processes', icon: 'processes' },
  { label: 'Process areas', href: '/areas', icon: 'areas' },
  { label: 'Sources library', href: '/sources', icon: 'sources' },
  { label: 'Settings and access', href: '/settings', icon: 'settings' },
];

/**
 * The sidebar item to highlight. Pages for a single process (`/p/...`) belong to Processes,
 * and a group without its own link belongs to All groups.
 */
export function activeHref(pathname: string, groupHrefs: string[] = []): string | null {
  const section = `/${pathname.split('/')[1] ?? ''}`;
  if (section === '/p') return '/processes';
  if (section === '/groups') return groupHrefs.find((href) => `${pathname}/`.startsWith(`${href}/`)) ?? '/groups';
  return NAV.find((item) => item.href === section)?.href ?? null;
}
