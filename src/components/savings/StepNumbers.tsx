import formStyles from '@/components/form/Form.module.css';
import { Problem } from '@/components/form/Problem';
import { STEP_FIELDS, type SavingsStep, type StepField, fieldName, stepPart, today, whatIf } from '@/lib/savings';
import { NumberInput } from './NumberInput';
import styles from './Savings.module.css';
import type { Values } from './useNumbers';

const LABELS: Record<StepField, string> = {
  minutes: 'Minutes each time',
  wrongIn100: 'Goes wrong, out of 100',
  minutesToFix: 'Minutes to put one right',
  fees: 'Fees each time (SGD)',
};

type Props = {
  step: SavingsStep;
  values: Values;
  /** What is wrong with a field, by its name in this part. */
  problem: (field: string) => string | undefined;
  /** How often the whole process happens, as typed. */
  usual: string;
  onChange: (field: string, value: string) => void;
};

export function StepNumbers({ step, values, problem, usual, onChange }: Props) {
  const { id, name, who, outside, saved } = step;
  const part = stepPart(id);
  const input = (field: string, more: { label?: string; placeholder?: string; hint?: string }) => {
    const wrong = problem(field);
    const inputName = fieldName(part, field);
    return (
      <NumberInput
        name={inputName}
        label={more.label}
        placeholder={more.placeholder}
        value={values[field]}
        isWrong={Boolean(wrong)}
        describedBy={[wrong && `${inputName}-problem`, more.hint].filter(Boolean).join(' ') || undefined}
        onChange={(value) => onChange(field, value)}
      />
    );
  };
  const problemOf = (field: string, column?: string) => {
    const wrong = problem(field);
    return <Problem id={`${fieldName(part, field)}-problem`}>{wrong && (column ? `${column}: ${wrong}` : wrong)}</Problem>;
  };

  return (
    <section className={styles.panel} aria-labelledby="numbers">
      <h2 id="numbers" tabIndex={-1}>
        {name}
      </h2>
      <p className={formStyles.hint}>
        {outside
          ? `${who}, an outside company, does this. Put what you pay them under fees, and count only your own people's minutes.`
          : `Done by ${who}.`}
      </p>
      <p className={formStyles.hint}>
        {saved ? `${saved.by} put these in on ${saved.at}.` : 'Nobody has put in numbers for this step yet.'}
      </p>
      <div className={styles.grid} role="group" aria-label="Numbers today, and what if">
        <span />
        <b aria-hidden="true">Today</b>
        <b aria-hidden="true">What if</b>
        {STEP_FIELDS.map((field) => (
          <div key={field} className={styles.line}>
            <span aria-hidden="true">{LABELS[field]}</span>
            {input(today(field), { label: `${LABELS[field]}, today` })}
            {input(whatIf(field), {
              label: `${LABELS[field]}, what if`,
              placeholder: values[today(field)],
              hint: 'what-if-hint',
            })}
            {(problem(today(field)) || problem(whatIf(field))) && (
              <div className={styles.wide}>
                {problemOf(today(field), 'Today')}
                {problemOf(whatIf(field), 'What if')}
              </div>
            )}
          </div>
        ))}
      </div>
      <p id="what-if-hint" className={formStyles.hint}>
        Leave “What if” empty where nothing would change.
      </p>
      <div className={formStyles.field}>
        <label htmlFor={fieldName(part, 'times')}>How often a month, if different</label>
        <p id="times-hint" className={formStyles.hint}>
          {usual.trim() ? `Leave it empty for ${usual.trim()}, the same as the process.` : 'Leave it empty for the same as the process.'}
        </p>
        {input('times', { hint: 'times-hint' })}
        {problemOf('times')}
      </div>
      <fieldset className={styles.how}>
        <legend>Where do today&apos;s numbers come from?</legend>
        {(
          [
            ['measured', 'Someone measured them'],
            ['guess', 'A best guess'],
          ] as const
        ).map(([value, label]) => (
          <label key={value}>
            <input
              type="radio"
              name={fieldName(part, 'how')}
              value={value}
              checked={values.how === value}
              onChange={() => onChange('how', value)}
            />
            {label}
          </label>
        ))}
      </fieldset>
    </section>
  );
}
