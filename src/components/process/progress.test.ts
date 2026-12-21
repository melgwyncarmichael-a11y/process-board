import { grantedTo } from '@/server/testing';
import { currentStep, processSteps } from './progress';

const get = (id: string) => grantedTo('mei-lin', id);

test('finds where the process is', () => {
  const onboarding = get('onboarding');
  const payroll = get('payroll-changes');
  expect(currentStep(payroll)).toBe('sources');
  expect(currentStep({ ...payroll, draft: { number: 1, openQuestions: 2 } })).toBe('draft');
  expect(currentStep(onboarding)).toBe('verify');
  expect(currentStep({ ...onboarding, version: { ...onboarding.version!, verified: 4 } })).toBe('approve');
  expect(currentStep(get('expense-claims'))).toBe('automate');
});

test('a version in review', () => {
  expect(processSteps(get('onboarding'))).toEqual([
    { id: 'sources', title: '1 Sources', status: '4 read, 1 on hold', state: 'done', href: '/p/onboarding/sources' },
    { id: 'draft', title: '2 Draft', status: 'Draft 3 · 0 questions open', state: 'done', href: '/p/onboarding/draft' },
    { id: 'verify', title: '3 Verify', status: '3 of 4 people done', state: 'current', href: '/p/onboarding' },
    { id: 'approve', title: '4 Approve', status: 'Approver: Daniel Ong', state: 'future', href: '/p/onboarding' },
    { id: 'automate', title: '5 Automate', status: 'Opens after approval', state: 'future', href: undefined },
  ]);
});

test('before there is a draft', () => {
  const steps = processSteps(get('payroll-changes'));
  expect(steps.map((s) => s.status)).toEqual([
    '1 ready, 1 transcribing, 1 on hold',
    'AI maps and asks',
    'Teams verify their steps',
    'Approver not chosen',
    'Opens after approval',
  ]);
  expect(steps[2].href).toBe('/p/payroll-changes/verify');
});

test('an approved version opens Automate', () => {
  const steps = processSteps(get('expense-claims'));
  expect(steps.map((s) => s.state)).toEqual(['done', 'done', 'done', 'done', 'current']);
  expect(steps[3].status).toBe('Approved by Daniel Ong');
  expect(steps[4].href).toBe('/p/expense-claims/v/2/automate');
});

test('one open question reads as singular', () => {
  const p = get('payroll-changes');
  expect(processSteps({ ...p, draft: { number: 1, openQuestions: 1 } })[1].status).toBe('Draft 1 · 1 question open');
});

test('names the approver before there is a version', () => {
  expect(processSteps(get('recruitment'))[3].status).toBe('Approver: Daniel Ong');
});
