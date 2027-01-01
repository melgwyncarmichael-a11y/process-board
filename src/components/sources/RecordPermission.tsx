'use client';

import Link from 'next/link';
import form from '@/components/form/Form.module.css';
import { NotSent } from '@/components/form/NotSent';
import { Problem } from '@/components/form/Problem';
import { problemMark, useServerForm } from '@/components/form/useServerForm';
import { MAX_NOTE, type PermissionState } from '@/lib/sources';
import { recordPermission } from '@/server/source-actions';
import styles from './Sources.module.css';

type Props = {
  processId: string;
  source: { id: string; name: string; visibleKey: string; sees: string };
};

export function RecordPermission({ processId, source }: Props) {
  const start: PermissionState = { values: { note: '' }, errors: {} };
  const { state, sending, notSent, form: formProps } = useServerForm(recordPermission, start);
  const { note } = state.errors;
  return (
    <section className={`${styles.box} ${styles.ask}`} aria-labelledby="permission-heading">
      <h2 id="permission-heading">Permission to use {source.name}</h2>
      <p>The people in it are outside the company, so they can&apos;t answer here. Write down how they agreed.</p>
      <p>{source.sees}</p>
      <form {...formProps} className={styles.section}>
        <input type="hidden" name="processId" value={processId} />
        <input type="hidden" name="sourceId" value={source.id} />
        <input type="hidden" name="visible" value={source.visibleKey} />
        <div className={form.field}>
          <label htmlFor="note">How did they agree?</label>
          <p id="note-hint" className={form.hint}>
            For example, &quot;By email on 2 December&quot;. Everyone working on this process can see it.
          </p>
          <input
            id="note"
            name="note"
            type="text"
            maxLength={MAX_NOTE}
            autoComplete="off"
            defaultValue={state.values.note}
            aria-describedby={note ? 'note-hint note-problem' : 'note-hint'}
            aria-invalid={Boolean(note)}
            data-problem={problemMark(note)}
          />
          <Problem id="note-problem">{note}</Problem>
        </div>
        <NotSent show={notSent} />
        <div className={form.actions}>
          <button type="submit" className="btn btn-primary" aria-disabled={sending}>
            {sending ? 'Saving…' : 'Save'}
          </button>
          <Link href={`/p/${processId}/sources`} className="btn">
            Cancel
          </Link>
        </div>
      </form>
    </section>
  );
}
