import { seenBy } from '@/server/testing';
import { canOpenAutomate } from './automate';

test.each([
  ['onboarding', 1, false],
  ['expense-claims', 2, true],
  ['expense-claims', 1, false],
  ['expense-claims', 99, false],
  ['payroll-changes', 1, false],
  ['disciplinary-cases', 1, false],
])('%s version %i can open Automate: %s', (id, version, expected) => {
  expect(canOpenAutomate(seenBy('mei-lin', id), version)).toBe(expected);
});
