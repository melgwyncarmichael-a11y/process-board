import 'server-only';

/** The role switcher is for development. A production build needs DEMO_ROLES=1 to turn it on. */
export function demoRolesEnabled(): boolean {
  return process.env.NODE_ENV !== 'production' || process.env.DEMO_ROLES === '1';
}
