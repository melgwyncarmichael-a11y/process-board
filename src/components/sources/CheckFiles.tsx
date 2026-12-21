'use client';

import form from '@/components/form/Form.module.css';
import { Problem } from '@/components/form/Problem';
import { problemMark } from '@/components/form/useServerForm';
import { type Colleague, KINDS, type NewSource, type SourceKind, type SourceProblem, type Whose, sizeLabel, wordsLabel } from '@/lib/sources';
import styles from './Sources.module.css';

export type Item = NewSource & { key: string; problem?: SourceProblem };

const CHOICES: [Whose, string][] = [
  ['mine', 'Only mine'],
  ['colleagues', "Colleagues'. Each one is asked first"],
  ['outside', 'Someone outside the company'],
  ['nobody', "Nobody's. It's an official document"],
];

type Props = {
  item: Item;
  colleagues: Colleague[];
  onChange: (change: Partial<NewSource>) => void;
  onRemove: () => void;
};

/** One file or pasted text, before it is added. The boxes have no names: nothing here is a form. */
export function CheckFile({ item, colleagues, onChange, onRemove }: Props) {
  const { key, name, kind, bytes, words, whose, people, problem } = item;
  const id = `item-${key}`;
  const says = (field: SourceProblem['field']) => (problem?.field === field ? problem.text : undefined);
  const badFile = says('file');

  return (
    <div role="group" aria-labelledby={id} className={styles.item}>
      <div className={styles.itemHead}>
        <div>
          <b id={id}>{name}</b>
          <span className={`${form.hint} ${styles.line}`}>
            {words === undefined ? sizeLabel(bytes ?? 0) : wordsLabel(words)}
          </span>
        </div>
        <button type="button" className={`btn ${styles.small}`} onClick={onRemove} data-problem={problemMark(badFile)}>
          Remove{' '}<span className="visually-hidden">{name}</span>
        </button>
      </div>
      <Problem id={`${id}-file`}>{badFile}</Problem>
      {!badFile && (
        <>
          <div className={`${form.field} ${styles.type}`}>
            <label htmlFor={`${id}-kind`}>Type</label>
            <select id={`${id}-kind`} value={kind} onChange={(e) => onChange({ kind: e.target.value as SourceKind })}>
              {Object.entries(KINDS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <fieldset className={styles.whose} aria-describedby={problem ? `${id}-whose` : undefined}>
            <legend>Whose words are in it?</legend>
            {CHOICES.map(([value, label], i) => (
              <div key={value}>
                <label className={styles.choice}>
                  <input
                    type="radio"
                    name={`${id}-choice`}
                    checked={whose === value}
                    onChange={() => onChange({ whose: value })}
                    data-problem={problemMark(i === 0 && says('whose'))}
                  />
                  {label}
                </label>
                {value === 'colleagues' && whose === value && (
                  <div className={styles.people} role="group" aria-label="Which colleagues?">
                    {colleagues.length === 0 && (
                      <p className={form.hint}>No one else can open this process yet, so there is no one to ask.</p>
                    )}
                    {colleagues.map((c, n) => (
                      <label key={c.id} className={styles.choice}>
                        <input
                          type="checkbox"
                          checked={people.includes(c.id)}
                          onChange={(e) =>
                            onChange({ people: e.target.checked ? [...people, c.id] : people.filter((p) => p !== c.id) })
                          }
                          data-problem={problemMark(n === 0 && says('people'))}
                        />
                        {c.label}
                      </label>
                    ))}
                  </div>
                )}
                {value === 'outside' && whose === value && (
                  <p className={`${form.hint} ${styles.people}`}>
                    It stays on hold until you write down how they agreed. You can do that after adding it.
                  </p>
                )}
              </div>
            ))}
            <Problem id={`${id}-whose`}>{says('whose') ?? says('people')}</Problem>
          </fieldset>
        </>
      )}
    </div>
  );
}
