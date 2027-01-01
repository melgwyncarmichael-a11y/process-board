/** The sums behind the Savings page. The page uses them while someone types, and the server for what is saved. */

export type StepNumbers = {
  minutes: number;
  /** How many go wrong, out of 100. */
  wrongIn100: number;
  /** To put one right. */
  minutesToFix: number;
  /** Paid each time, such as to an outside company. */
  fees: number;
};
export type ProcessNumbers = { timesAMonth: number; hourlyCost: number; setupCost: number; monthlyCost: number };
export type StepField = keyof StepNumbers;
export type ProcessField = keyof ProcessNumbers;

export const STEP_FIELDS: StepField[] = ['minutes', 'wrongIn100', 'minutesToFix', 'fees'];
export const PROCESS_FIELDS: ProcessField[] = ['timesAMonth', 'hourlyCost', 'setupCost', 'monthlyCost'];

/** times: only if it differs from the process. whatIf: only what would change. */
export type StepSavings = { stepId: string; times?: number; today: StepNumbers; whatIf?: Partial<StepNumbers> };

/** A month. */
export type Totals = { hours: number; cost: number; errors: number };
export type Savings = {
  steps: { stepId: string; today: Totals; after: Totals }[];
  today: Totals;
  /** The cost includes what the changes cost each month. */
  after: Totals;
  saved: Totals;
  /** Whole months. null: never. */
  paysBackIn: number | null;
  firstYear: number;
};

function monthOf(times: number, hourlyCost: number, step: StepNumbers): Totals {
  const errors = (times * step.wrongIn100) / 100;
  const hours = (times * step.minutes + errors * step.minutesToFix) / 60;
  return { hours, errors, cost: hours * hourlyCost + times * step.fees };
}

const add = (list: Totals[]): Totals => ({
  hours: list.reduce((sum, t) => sum + t.hours, 0),
  cost: list.reduce((sum, t) => sum + t.cost, 0),
  errors: list.reduce((sum, t) => sum + t.errors, 0),
});

export function savingsFor(process: ProcessNumbers, list: StepSavings[]): Savings {
  const { timesAMonth, hourlyCost, setupCost, monthlyCost } = process;
  const steps = list.map(({ stepId, times = timesAMonth, today, whatIf }) => ({
    stepId,
    today: monthOf(times, hourlyCost, today),
    after: monthOf(times, hourlyCost, { ...today, ...whatIf }),
  }));
  const today = add(steps.map((s) => s.today));
  const work = add(steps.map((s) => s.after));
  const after = { ...work, cost: work.cost + monthlyCost };
  // In whole cents, so that tiny errors in the computer's sums can't look like a saving or add a month.
  const cents = (amount: number) => Math.round(amount * 100);
  const cost = cents(today.cost - after.cost);
  return {
    steps,
    today,
    after,
    saved: { hours: today.hours - after.hours, cost: today.cost - after.cost, errors: today.errors - after.errors },
    paysBackIn: cost > 0 ? Math.ceil(cents(setupCost) / cost) : null,
    firstYear: (today.cost - after.cost) * 12 - setupCost,
  };
}

const MOST = 1_000_000;

/** What someone typed, or null if it isn't a number the page can use. */
export function readNumber(typed: string): number | null {
  const text = typed.trim();
  // "12." is allowed, because people pass through it on the way to "12.5".
  if (!/\d/.test(text) || !/^(\d+|\d{1,3}(,\d{3})+)?(\.\d{0,2})?$/.test(text)) return null;
  const number = Number(text.replaceAll(',', ''));
  return number <= MOST ? number : null;
}

export function checkNumber(field: StepField | ProcessField, typed: string): string | undefined {
  if (typed.trim() === '') return 'Put in a number. Use 0 if there is none.';
  const number = readNumber(typed);
  if (field === 'wrongIn100' && (number === null || number > 100)) return 'Use a number from 0 to 100.';
  if (number === null) return 'Use a number from 0 to 1,000,000, such as 12 or 12.50.';
}

/** For show, such as "4,702" or "6.5". */
export function amount(value: number, decimals = 0): string {
  const shown = value.toLocaleString('en-GB', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return /[1-9]/.test(shown) ? shown : shown.replace('-', '');
}

export type NumbersKind = 'measured' | 'guess';
export const isNumbersKind = (value: unknown): value is NumbersKind => value === 'measured' || value === 'guess';

/** `rev` changes with every save, so nobody replaces numbers they haven't seen. */
type Saved = { rev: string; by: string; at: string };
export type SavedStep = Omit<StepSavings, 'stepId'> & Saved & { how: NumbersKind };
export type SavedProcess = ProcessNumbers & Saved;

export type SavingsStep = {
  id: string;
  name: string;
  /** The team or company that does it. */
  who: string;
  outside: boolean;
  saved: SavedStep | null;
};
export type SavingsView =
  | { canSee: false }
  | {
      canSee: true;
      canSave: boolean;
      /** null: no draft, so no steps. */
      draft: number | null;
      process: SavedProcess | null;
      steps: SavingsStep[];
      /** How many steps with numbers aren't on the map now. Their numbers are kept. */
      setAside: number;
    };

/** The names of the fields in the form. One part is the process, or one step. */
export const PROCESS_PART = 'process';
export const stepPart = (stepId: string) => `step:${stepId}`;
export const fieldName = (part: string, field: string) => `${part}:${field}`;

/** errors: by the name of the field. problems: about a whole part. revs: what the next save replaces. */
export type SaveState = {
  errors: Record<string, string>;
  problems: string[];
  revs: Record<string, string>;
  /** Only sent back when something is wrong, for browsers without JavaScript. */
  values: Record<string, string>;
  /** Changes with every successful save. */
  saved?: string;
};

/** What was typed in one part of the form, by field. */
type Typed = (field: string) => string;
type Read<T> = { numbers: T; errors: Record<string, string> };
export type StepInput = Omit<StepSavings, 'stepId'> & { how: NumbersKind };

/** numbers: null if a field is wrong or missing. */
export function readProcess(typed: Typed): Read<ProcessNumbers | null> {
  const errors: Record<string, string> = {};
  for (const field of PROCESS_FIELDS) {
    const wrong = checkNumber(field, typed(field));
    if (wrong) errors[field] = wrong;
  }
  if (Object.keys(errors).length > 0) return { numbers: null, errors };
  return { numbers: Object.fromEntries(PROCESS_FIELDS.map((f) => [f, readNumber(typed(f))])) as ProcessNumbers, errors };
}

export const today = (field: StepField) => `today:${field}`;
export const whatIf = (field: StepField) => `whatIf:${field}`;
export const STEP_INPUTS = [...STEP_FIELDS.map(today), ...STEP_FIELDS.map(whatIf), 'times'];

const isBlank = (value: string) => value.trim() === '';
export const allBlank = (fields: string[], typed: Typed) => fields.every((f) => isBlank(typed(f)));

/** Without errors, numbers: null means every field is empty, so this step has none. */
export function readStep(typed: Typed): Read<StepInput | null> {
  const errors: Record<string, string> = {};
  if (allBlank(STEP_INPUTS, typed)) return { numbers: null, errors };
  const read = (name: string, field: StepField | ProcessField) => {
    const wrong = checkNumber(field, typed(name));
    if (wrong) errors[name] = wrong;
    return readNumber(typed(name))!;
  };
  const now = Object.fromEntries(STEP_FIELDS.map((f) => [f, read(today(f), f)])) as StepNumbers;
  const changed = STEP_FIELDS.filter((f) => !isBlank(typed(whatIf(f))))
    .map((f) => [f, read(whatIf(f), f)] as const)
    .filter(([f, value]) => value !== now[f]);
  const times = isBlank(typed('times')) ? undefined : read('times', 'timesAMonth');
  const how = typed('how');
  if (Object.keys(errors).length > 0) return { numbers: null, errors };
  return {
    numbers: {
      today: now,
      whatIf: changed.length > 0 ? Object.fromEntries(changed) : undefined,
      times,
      how: isNumbersKind(how) ? how : 'guess',
    },
    errors,
  };
}
