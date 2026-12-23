import formStyles from '@/components/form/Form.module.css';
import { Problem } from '@/components/form/Problem';
import { PROCESS_FIELDS, PROCESS_PART, type ProcessField, type SavedProcess, fieldName } from '@/lib/savings';
import { NumberInput } from './NumberInput';
import styles from './Savings.module.css';
import type { Values } from './useNumbers';

const LABELS: Record<ProcessField, [label: string, hint: string]> = {
  timesAMonth: ['How often it happens a month', 'Such as 25 new joiners.'],
  hourlyCost: ['Average cost of an hour (SGD)', "One average for everyone, so nobody's pay can be worked out."],
  setupCost: ['Cost of the changes, once (SGD)', 'Such as buying or building something. Use 0 if there is none.'],
  monthlyCost: ['Cost of the changes, every month (SGD)', 'Such as a licence. Use 0 if there is none.'],
};

type Props = {
  saved: SavedProcess | null;
  values: Values;
  problem: (field: string) => string | undefined;
  onChange: (field: string, value: string) => void;
};

export function ProcessNumbers({ saved, values, problem, onChange }: Props) {
  return (
    <section className={styles.panel} aria-labelledby="process-numbers">
      <h2 id="process-numbers">The whole process</h2>
      {saved && (
        <p className={formStyles.hint}>
          {saved.by} put these in on {saved.at}.
        </p>
      )}
      <div className={styles.fields}>
        {PROCESS_FIELDS.map((field) => {
          const name = fieldName(PROCESS_PART, field);
          const [label, hint] = LABELS[field];
          const wrong = problem(field);
          return (
            <div key={field} className={formStyles.field}>
              <label htmlFor={name}>{label}</label>
              <p id={`${name}-hint`} className={formStyles.hint}>
                {hint}
              </p>
              <NumberInput
                name={name}
                value={values[field]}
                isWrong={Boolean(wrong)}
                describedBy={wrong ? `${name}-problem ${name}-hint` : `${name}-hint`}
                onChange={(value) => onChange(field, value)}
              />
              <Problem id={`${name}-problem`}>{wrong}</Problem>
            </div>
          );
        })}
      </div>
    </section>
  );
}
