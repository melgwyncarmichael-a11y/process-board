import { NAV, activeHref } from './nav';

test('lists the five sections in order', () => {
  expect(NAV).toEqual([
    { label: 'Home', href: '/', icon: 'home' },
    { label: 'Processes', href: '/processes', icon: 'processes' },
    { label: 'Process areas', href: '/areas', icon: 'areas' },
    { label: 'Sources library', href: '/sources', icon: 'sources' },
    { label: 'Settings and access', href: '/settings', icon: 'settings' },
  ]);
});

test.each([
  ['/', '/'],
  ['/processes', '/processes'],
  ['/p/onboarding', '/processes'],
  ['/p/onboarding/draft', '/processes'],
  ['/areas', '/areas'],
  ['/processes-old', null],
])('%s highlights %s', (pathname, expected) => {
  expect(activeHref(pathname)).toBe(expected);
});
