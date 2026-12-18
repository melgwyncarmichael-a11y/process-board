export type NavItem = { label: string; href: string };

export const NAV: NavItem[] = [
  { label: 'Home', href: '/' },
  { label: 'Processes', href: '/processes' },
  { label: 'Process areas', href: '/areas' },
  { label: 'Sources library', href: '/sources' },
  { label: 'Settings and access', href: '/settings' },
];

/** The sidebar item to highlight. Pages for a single process (`/p/...`) belong to Processes. */
export function activeHref(pathname: string): string | null {
  const section = `/${pathname.split('/')[1] ?? ''}`;
  if (section === '/p') return '/processes';
  return NAV.find((item) => item.href === section)?.href ?? null;
}
