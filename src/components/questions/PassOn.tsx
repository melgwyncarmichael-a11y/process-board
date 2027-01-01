'use client';

import Link from 'next/link';
import form from '@/components/form/Form.module.css';
import { NotSent } from '@/components/form/NotSent';
import { Problem } from '@/components/form/Problem';
import { problemMark, useServerForm } from '@/components/form/useServerForm';
import type { Colleague } from '@/lib/sources';
import { passOn } from '@/server/question-actions';
import styles from './Questions.module.css';

type Props = { processId: string; processName: string; list: boolean; id: string; people: Colleague[]; backHref: string };

export function PassOn({ processId, processName, list, id, people, backHref }: Props) {
  const { state, sending, notSent, form: formProps } = useServerForm(passOn, { values: { personId: people[0].id }, errors: {} });
  const { personId } = state.errors;
  return (
    <form {...formProps} className={styles.panel}>
      <input type="hidden" name="processId" value={processId} />
      <input type="hidden" name="questionId" value={id} />
      <input type="hidden" name="list" value={list ? '1' : ''} />
      <div className={form.field}>
        <label htmlFor={`ask-${id}`}>Who should answer?</label>
        <p id={`ask-${id}-hint`} className={form.hint}>
          People working on {processName} who can answer. They&apos;ll see it on their Home.
        </p>
        <select
          id={`ask-${id}`}
          name="personId"
          defaultValue={state.values.personId}
          aria-describedby={`ask-${id}-hint${personId ? ` ask-${id}-problem` : ''}`}
          aria-invalid={Boolean(personId)}
          data-problem={problemMark(personId)}
        >
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
        <Problem id={`ask-${id}-problem`}>{personId}</Problem>
      </div>
      <p className={form.hint}>Anything you&apos;ve typed isn&apos;t passed on. It&apos;s deleted.</p>
      <NotSent show={notSent} />
      <div className={form.actions}>
        <button type="submit" className="btn btn-primary" aria-disabled={sending}>
          Ask them
        </button>
        <Link href={backHref} className="btn">
          Keep it
        </Link>
      </div>
    </form>
  );
}
