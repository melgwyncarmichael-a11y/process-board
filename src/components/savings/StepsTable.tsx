import Link from 'next/link';
import table from '@/components/Table.module.css';
import { type Savings, type SavingsStep, type StepInput, type Totals, amount } from '@/lib/savings';
import styles from './Savings.module.css';

type Props = {
  steps: SavingsStep[];
  chosen: string;
  numbers: (stepId: string) => StepInput | null;
  /** null until the numbers of the whole process are in. */
  savings: Savings | null;
  isEdited: (stepId: string) => boolean;
  href: (stepId: string) => string;
};

const COLUMNS: [label: string, key: keyof Totals, decimals: number][] = [
  ['Hours a month', 'hours', 1],
  ['Cost a month (SGD)', 'cost', 0],
  ['Errors a month', 'errors', 1],
];

export function StepsTable({ steps, chosen, numbers, savings, isEdited, href }: Props) {
  return (
    <div className={table.scroll}>
      <table className={`${table.table} ${styles.steps}`}>
        <caption className="visually-hidden">Each step a month, today and after the changes</caption>
        <thead>
          <tr>
            <th scope="col">Step</th>
            {COLUMNS.map(([label]) => (
              <th key={label} scope="col">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {steps.map(({ id, name }) => {
            const sums = savings?.steps.find((s) => s.stepId === id);
            const has = numbers(id);
            return (
              <tr key={id} className={id === chosen ? styles.chosen : undefined}>
                <th scope="row">
                  <Link href={href(id)} aria-current={id === chosen ? 'true' : undefined}>
                    {name}
                  </Link>
                  {isEdited(id) && <span className={styles.note}>Not saved</span>}
                </th>
                {sums ? (
                  COLUMNS.map(([label, key, decimals]) => {
                    const [now, then] = [amount(sums.today[key], decimals), amount(sums.after[key], decimals)];
                    return (
                      <td key={label}>
                        {now}
                        {then !== now && (
                          <b>
                            {' '}
                            <span aria-hidden="true">→</span>
                            <span className="visually-hidden">, after:</span> {then}
                          </b>
                        )}
                      </td>
                    );
                  })
                ) : (
                  <td colSpan={COLUMNS.length} className={styles.none}>
                    {has ? 'Has numbers' : 'No numbers yet'}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
