import { type StepNumbers, amount, checkNumber, readNumber, savingsFor } from './savings';

const n = (minutes: number, wrongIn100: number, minutesToFix: number, fees: number): StepNumbers => ({ minutes, wrongIn100, minutesToFix, fees });
const process = { timesAMonth: 25, hourlyCost: 45, setupCost: 6000, monthlyCost: 120 };
const salary = { stepId: 'email-salary', today: n(15, 16, 25, 0), whatIf: { minutes: 3, wrongIn100: 2 } };
const onboarding = [
  { stepId: 'offer-signed', today: n(10, 0, 0, 0) },
  { stepId: 'ask-it-laptop', today: n(12, 12, 20, 0) },
  { stepId: 'chase-role', today: n(40, 4, 20, 0) },
  { stepId: 'set-up-laptop', today: n(40, 12, 45, 0) },
  { stepId: 'deliver-laptop', today: n(0, 0, 0, 35) },
  salary,
  { stepId: 'add-to-payroll', today: n(12, 10, 25, 0) },
  { stepId: 'plan-first-week', today: n(60, 0, 0, 0) },
];

test('the sums of the sketch', () => {
  const { today, after, saved, paysBackIn, firstYear } = savingsFor(process, onboarding);
  expect(today.hours).toBeCloseTo(85.04, 2);
  expect(today.cost).toBeCloseTo(4701.875, 3);
  expect(saved.hours).toBeCloseTo(6.4583, 4);
  expect(saved.cost).toBeCloseTo(170.625, 3);
  expect(saved.errors).toBeCloseTo(3.5, 5);
  expect(after.cost).toBeCloseTo(today.cost - 170.625, 3);
  expect(paysBackIn).toBe(36);
  expect(firstYear).toBeCloseTo(-3952.5, 1);
});

test('without a what-if, or with only part of one, the rest stays as today', () => {
  const [step] = savingsFor(process, [{ ...salary, whatIf: { fees: 2 } }]).steps;
  expect(step.after.hours).toBe(step.today.hours);
  expect(step.after.cost).toBeCloseTo(step.today.cost + 50, 5);
  const none = savingsFor({ ...process, monthlyCost: 0, setupCost: 0 }, [{ ...salary, whatIf: undefined }]);
  expect(none.saved).toEqual({ hours: 0, cost: 0, errors: 0 });
  expect(none.paysBackIn).toBeNull();
});

test('a step can happen more or less often than the process', () => {
  const { today } = savingsFor(process, [{ ...salary, times: 50 }]);
  expect(today.errors).toBe(8);
  expect(savingsFor(process, [{ ...salary, times: 0 }]).today).toEqual({ hours: 0, cost: 0, errors: 0 });
});

test('a loss never pays back, and more errors show as fewer than none avoided', () => {
  const worse = savingsFor(process, [{ ...salary, whatIf: { minutes: 20, wrongIn100: 20 } }]);
  expect(worse.saved.cost).toBeLessThan(0);
  expect(worse.saved.errors).toBeCloseTo(-1, 5);
  expect(worse.paysBackIn).toBeNull();
});

test('pays back at once without a one-off cost, and in whole months otherwise', () => {
  const free = { ...process, monthlyCost: 0 };
  const fee = { stepId: 'x', today: n(0, 0, 0, 4), whatIf: { fees: 0 } };
  expect(savingsFor({ ...free, setupCost: 0 }, [fee]).paysBackIn).toBe(0);
  expect(savingsFor({ ...free, setupCost: 300 }, [fee]).paysBackIn).toBe(3);
  expect(savingsFor({ ...free, setupCost: 301 }, [fee]).paysBackIn).toBe(4);
  // 0.1 x 3 is a little over 0.3 in a computer. That mustn't add a month.
  expect(savingsFor({ ...free, timesAMonth: 3, setupCost: 0.9 }, [{ ...fee, today: n(0, 0, 0, 0.1) }]).paysBackIn).toBe(3);
});

test('no steps', () => {
  expect(savingsFor(process, [])).toMatchObject({ steps: [], today: { hours: 0, cost: 0, errors: 0 }, paysBackIn: null });
});

test.each([
  ['15', 15], [' 1,500 ', 1500], ['0', 0], ['12.5', 12.5], ['.5', 0.5], ['007', 7], ['1000000', 1_000_000],
  ['', null], ['  ', null], ['-1', null], ['1e3', null], ['abc', null], ['1,50', null], ['1.234', null],
  ['1000001', null], ['Infinity', null], ['٣', null],
])('reads %j as %j', (typed, number) => {
  expect(readNumber(typed)).toBe(number);
});

test('says what is wrong with a number', () => {
  expect(checkNumber('minutes', '')).toBe('Put in a number. Use 0 if there is none.');
  expect(checkNumber('minutes', '-3')).toBe('Use a number from 0 to 1,000,000, such as 12 or 12.50.');
  expect(checkNumber('wrongIn100', '101')).toBe('Use a number from 0 to 100.');
  expect(checkNumber('wrongIn100', '100')).toBeUndefined();
  expect(checkNumber('timesAMonth', '25')).toBeUndefined();
});

test('amounts are rounded once, and never show as minus nothing', () => {
  expect(amount(6.4583, 1)).toBe('6.5');
  expect(amount(-0.04, 1)).toBe('0.0');
  expect(amount(-3952.5)).toMatch(/^-3,95[23]$/);
  expect(amount(1234567)).toBe('1,234,567');
});

test('an exact number of months stays exact when there are cents', () => {
  for (const [setupCost, fees, months] of [[2.1, 0.3, 7], [0.07, 0.01, 7], [10.8, 0.3, 36]]) {
    const saved = savingsFor(
      { timesAMonth: 1, hourlyCost: 0, setupCost, monthlyCost: 0 },
      [{ stepId: 'a', today: { minutes: 0, wrongIn100: 0, minutesToFix: 0, fees }, whatIf: { fees: 0 } }],
    );
    expect(saved.paysBackIn).toBe(months);
  }
});
