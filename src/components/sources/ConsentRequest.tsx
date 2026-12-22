import form from '@/components/form/Form.module.css';
import type { Asked } from '@/lib/sources';
import { answerConsent } from '@/server/source-actions';
import { PromiseList } from './Promises';
import styles from './Sources.module.css';

type Props = { processId: string; processName: string; source: Asked };

export function ConsentRequest({ processId, processName, source }: Props) {
  const { id, name, addedBy, answer, before, shows, hidden, visible } = source;
  return (
    <section className={`${styles.box} ${styles.ask}`} aria-labelledby={`ask-${id}`}>
      <h2 id={`ask-${id}`}>
        Can {name} be used to map {processName}?
      </h2>
      <p>
        Your words are in it. {addedBy} added it.
        {before && ' You said yes before.'}
        {answer === 'given' && ' You said yes.'}
        {answer === 'refused' && ' You said no.'}
      </p>
      {shows.map((s) => (
        <p key={s.label}>
          {before && s.isNew ? 'Since then, ' : ''}
          {s.by} chose to let the AI see <b>{s.label}</b> in it. The reason: “{s.reason}”
        </p>
      ))}
      {hidden && (
        <p>
          {shows.length > 0 ? 'Still hidden' : 'Hidden from the AI'}: {hidden}.
        </p>
      )}
      <div className={styles.promised}>
        <PromiseList />
      </div>
      <p>You can change your mind at any time.</p>
      <form action={answerConsent} className={form.actions}>
        <input type="hidden" name="processId" value={processId} />
        <input type="hidden" name="sourceId" value={id} />
        <input type="hidden" name="visible" value={visible} />
        <button type="submit" name="answer" value="given" className="btn btn-primary">
          Yes, use it
        </button>
        <button type="submit" name="answer" value="refused" className="btn">
          No, don&apos;t use it
        </button>
      </form>
    </section>
  );
}
