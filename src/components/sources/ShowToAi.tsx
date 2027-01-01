'use client';

import Link from 'next/link';
import form from '@/components/form/Form.module.css';
import { PageHeading } from '@/components/PageHeading';
import { NotSent } from '@/components/form/NotSent';
import { Problem } from '@/components/form/Problem';
import { problemMark, useServerForm } from '@/components/form/useServerForm';
import { MAX_REASON, PRIVATE, type Private, type ReasonState } from '@/lib/privacy';
import type { SourceRow } from '@/lib/sources';
import { showToAi } from '@/server/privacy-actions';

type Props = {
  processId: string;
  source: Pick<SourceRow, 'id' | 'name' | 'asksAgain' | 'usedBy' | 'usedInSteps'>;
  what: Private;
};

const START: ReasonState = { values: { reason: '' }, errors: {} };

export function ShowToAi({ processId, source, what }: Props) {
  const { state, sending, notSent, form: formProps } = useServerForm(showToAi, START);
  const { reason } = state.errors;
  return (
    <>
      <PageHeading title={`Let the AI see ${PRIVATE[what]}?`}>
        <p>
          Only in <b>{source.name}</b>. This is logged, and the process owner is told.
        </p>
        {source.asksAgain && (
          <p>Everyone else who agreed to this source is asked again. It&apos;s on hold until they say yes.</p>
        )}
        {source.usedBy && (
          <p>
            Draft {source.usedBy} read it with these hidden.{' '}
            {source.asksAgain && source.usedInSteps > 0
              ? 'Its words disappear from the map until everyone agrees.'
              : "That draft won't change."}
          </p>
        )}
      </PageHeading>
      <form {...formProps} className={`${form.form} ${form.narrow}`}>
        <input type="hidden" name="processId" value={processId} />
        <input type="hidden" name="sourceId" value={source.id} />
        <input type="hidden" name="what" value={what} />
        <div className={form.field}>
          <label htmlFor="reason">Why does the AI need them?</label>
          <p id="reason-hint" className={form.hint}>
            Everyone who is asked, and everyone working on this process, can see your reason.
          </p>
          <input
            id="reason"
            name="reason"
            type="text"
            maxLength={MAX_REASON}
            autoComplete="off"
            defaultValue={state.values.reason}
            aria-describedby={reason ? 'reason-hint reason-problem' : 'reason-hint'}
            aria-invalid={Boolean(reason)}
            data-problem={problemMark(reason)}
          />
          <Problem id="reason-problem">{reason}</Problem>
        </div>
        <NotSent show={notSent} />
        <div className={form.actions}>
          <Link href={`/p/${processId}/sources?preview=${source.id}`} className="btn">
            Keep them hidden
          </Link>
          <button type="submit" className="btn btn-danger" aria-disabled={sending}>
            {sending ? 'Saving…' : 'Let the AI see them'}
          </button>
        </div>
      </form>
    </>
  );
}
