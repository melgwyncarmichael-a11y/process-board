import form from '@/components/form/Form.module.css';
import type { DraftingView, LeftOut } from '@/lib/drafting';
import { startDraft } from '@/server/draft-actions';
import styles from './Drafting.module.css';
import { SendOnce } from './SendOnce';

const FIRST = 'Read sources and draft the workflow';
const WHY = {
  on_hold: 'on hold',
  refused: 'someone said no',
  transcribing: 'still being turned into text',
  no_words: "this demo can't read it",
} satisfies Record<LeftOut['why'], string>;

export type Start = Extract<DraftingView, { state: 'can_start' | 'nothing_to_read' | 'no_sample' }>;

type Props = { processId: string; view: Start; list?: boolean };

/** What the next draft will be made from, and the button that starts it. */
export function MakeDraft({ processId, view, list = false }: Props) {
  const makes = view.state === 'no_sample' ? 1 : view.makes;
  const first = makes === 1;
  const title = first ? 'Make the first draft' : `Make draft ${makes}`;
  const label = first ? FIRST : title;
  if (view.state !== 'can_start') {
    return (
      <section className={styles.box} aria-labelledby="make">
        <h2 id="make">{title}</h2>
        <p>
          {view.state === 'no_sample'
            ? "The real AI isn't connected yet, so this demo can't draft this process. So far it only has a draft for Payroll changes."
            : "The AI can't read any of the sources yet. Add one, or wait until everyone has agreed."}
        </p>
        <button type="button" className="btn btn-primary" disabled>
          {label}
        </button>
      </section>
    );
  }
  const { reads, leftOut, answers, open, canFail } = view;
  return (
    <section className={styles.box} aria-labelledby="make">
      <h2 id="make">{title}</h2>
      <ul>
        {first && (
          <li>
            The AI reads {reads.length} {reads.length === 1 ? 'source' : 'sources'}: {reads.join(', ')}.
          </li>
        )}
        {answers > 0 && (
          <li>{answers === 1 ? '1 new answer goes into it.' : `${answers} new answers go into it.`}</li>
        )}
        {open === 1 && <li>1 question is still open. It comes along, with anything people have typed.</li>}
        {open > 1 && <li>{open} questions are still open. They come along, with anything people have typed.</li>}
        {leftOut.map(({ name, why }, i) => (
          <li key={i}>
            Left out: {name} ({WHY[why]}).
          </li>
        ))}
      </ul>
      {!first && (
        <p className={form.hint}>
          Draft {makes - 1} is kept, so you can go back to it. Answers can&apos;t be changed once a draft has used them.
        </p>
      )}
      <form action={startDraft} className={styles.form}>
        <input type="hidden" name="processId" value={processId} />
        <input type="hidden" name="from" value={makes - 1} />
        <input type="hidden" name="list" value={list ? '1' : ''} />
        <div>
          <SendOnce>{label}</SendOnce>
        </div>
        {canFail && (
          <label className={`${form.hint} ${styles.fail}`}>
            <input type="checkbox" name="fail" value="1" /> Make the AI stop partway (development only)
          </label>
        )}
      </form>
    </section>
  );
}
