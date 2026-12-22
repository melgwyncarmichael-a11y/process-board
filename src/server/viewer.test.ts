import { demoPeople, getViewer } from './viewer';

const jar = vi.hoisted(() => ({ value: undefined as string | undefined }));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (name === 'demo_person' && jar.value !== undefined ? { name, value: jar.value } : undefined),
  }),
}));

afterEach(() => vi.unstubAllEnvs());

test.each([
  [undefined, 'Mei Lin'],
  ['nope', 'Mei Lin'],
  ['omar-hassan', 'Mei Lin'],
  ['siti-rahman', 'Siti Rahman'],
  ['raj-kumar', 'Raj Kumar'],
])('cookie %s is %s', async (value, name) => {
  jar.value = value;
  expect((await getViewer()).name).toBe(name);
});

test.each([
  ['', 'Mei Lin'],
  ['0', 'Mei Lin'],
  ['1', 'Raj Kumar'],
])('in production with DEMO_ROLES="%s" the cookie gives %s', async (flag, name) => {
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('DEMO_ROLES', flag);
  jar.value = 'raj-kumar';
  expect((await getViewer()).name).toBe(name);
});

test('offers eight people, labelled by their role on Onboarding', () => {
  expect(demoPeople().map(({ person, role }) => `${person.name}, ${role}`)).toEqual([
    'Mei Lin, owner',
    'Raj Kumar, verifier',
    'Siti Rahman, verifier',
    'Arjun Rao, verifier',
    'Daniel Ong, approver',
    'Farah Aziz, contributor',
    'Ben Carter, viewer',
    'Priya Nair, no access',
  ]);
});
