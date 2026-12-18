import { canOpenAutomate, getProcessSummary } from './process-summary';

const get = async (id: string) => {
  const p = await getProcessSummary(id);
  if (!p) throw new Error(`${id} not found`);
  return p;
};

test('a restricted process without access gives only its name', async () => {
  expect(await getProcessSummary('disciplinary-cases')).toEqual({
    access: 'none',
    id: 'disciplinary-cases',
    name: 'Disciplinary cases',
  });
});

test.each(['nope', 'constructor', '__proto__'])('%s is not a process', async (id) => {
  expect(await getProcessSummary(id)).toBeNull();
});

test.each([
  ['onboarding', 1, false],
  ['expense-claims', 2, true],
  ['expense-claims', 1, false],
  ['expense-claims', 99, false],
  ['payroll-changes', 1, false],
  ['disciplinary-cases', 1, false],
])('%s version %i can open Automate: %s', async (id, version, expected) => {
  expect(canOpenAutomate(await get(id), version)).toBe(expected);
});
