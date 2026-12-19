import { api } from './api';
import { PEOPLE } from './sample-data';
import { getViewer } from './viewer';

vi.mock('next/headers', () => ({ cookies: async () => new Map() }));
vi.mock('./viewer', () => ({ getViewer: vi.fn() }));
const as = (id: string) => vi.mocked(getViewer).mockResolvedValue(PEOPLE.find((p) => p.id === id)!);

test('gives each person their own view', async () => {
  as('raj-kumar');
  expect(await api.getProcess('onboarding')).toMatchObject({ access: 'granted', role: 'verifier' });
  as('priya-nair');
  expect(await api.getProcess('onboarding')).toEqual({ access: 'none', id: 'onboarding', name: 'Onboarding' });
});

test.each(['nope', 'constructor', '__proto__'])('%s is not a process', async (id) => {
  as('mei-lin');
  expect(await api.getProcess(id)).toBeNull();
});
