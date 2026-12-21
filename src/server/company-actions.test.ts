import { addCompany, removeCompany } from './company-actions';
import { PEOPLE } from './sample-data';
import { getData } from './store';
import { getViewer } from './viewer';

let jar = new Map<string, string>();
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    set: (name: string, value: string) => jar.set(name, value),
  }),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`to ${to}`);
  },
}));
vi.mock('./viewer', () => ({ getViewer: vi.fn() }));

const as = (id: string) => vi.mocked(getViewer).mockResolvedValue(PEOPLE.find((p) => p.id === id)!);
const start = { values: { name: '', does: '' }, errors: {} };
const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries({ processId: 'onboarding', ...fields })) data.append(key, value);
  return data;
};
const companies = async (id = 'onboarding') =>
  (await getData()).records.find((r) => r.id === id)!.companies?.map((c) => [c.name, c.does]);

beforeEach(() => {
  jar = new Map();
  as('mei-lin');
});

test('adds a company, clears the form and says so', async () => {
  const sent = form({ name: ' Clean  Co ', does: 'Prepares the desk' });
  expect(await addCompany(start, sent)).toEqual({ ...start, added: 'Clean Co' });
  expect(await companies()).toEqual([
    ['TechSupply', 'Delivers laptops'],
    ['Clean Co', 'Prepares the desk'],
  ]);
  // The same name on another process is fine, and so is the first company on one.
  await addCompany(start, form({ processId: 'payroll-changes', name: 'TechSupply', does: 'Pays' }));
  expect(await companies('payroll-changes')).toEqual([['TechSupply', 'Pays']]);
});

test.each([
  [{ name: ' ', does: 'x' }, { name: "Enter the company's name." }],
  [{ name: 'x'.repeat(81), does: 'x' }, { name: 'Use 80 characters or fewer.' }],
  [{ name: 'TECHsupply', does: 'x' }, { name: 'TechSupply is already on the list.' }],
  [{ name: 'Clean Co', does: '' }, { does: 'Say what they do, such as "Delivers laptops".' }],
  [{ name: 'Clean Co', does: 'x'.repeat(121) }, { does: 'Use 120 characters or fewer.' }],
])('%o is explained, and nothing is added', async (fields, errors) => {
  expect(await addCompany(start, form(fields))).toMatchObject({ errors });
  expect(await companies()).toHaveLength(1);
});

test.each(['raj-kumar', 'daniel-ong', 'ben-carter', 'priya-nair'])('%s cannot add or remove one', async (id) => {
  as(id);
  await expect(addCompany(start, form({ name: 'X', does: 'Y' }))).rejects.toThrow('to /p/onboarding/sources');
  await expect(removeCompany(form({ companyId: 'techsupply' }))).rejects.toThrow('to /p/onboarding/sources');
  expect(await companies()).toEqual([['TechSupply', 'Delivers laptops']]);
  expect(jar.size).toBe(0);
});

test('a contributor can remove one', async () => {
  as('farah-aziz');
  await expect(removeCompany(form({ companyId: 'techsupply' }))).rejects.toThrow('to /p/onboarding/sources');
  expect(await companies()).toEqual([]);
});
