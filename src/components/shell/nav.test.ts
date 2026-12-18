import { NAV, activeHref } from './nav';

test('lists the five sections in order', () => {
  expect(NAV).toEqual([
    { label: 'Home', href: '/' },
    { label: 'Processes', href: '/processes' },
    { label: 'Process areas', href: '/areas' },
    { label: 'Sources library', href: '/sources' },
    { label: 'Settings and access', href: '/settings' },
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
