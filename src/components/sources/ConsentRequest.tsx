import form from '@/components/form/Form.module.css';
import type { Asked } from '@/lib/sources';
import { answerConsent } from '@/server/source-actions';
import styles from './Sources.module.css';

const SAID = { waiting: '', given: 'You said yes.', refused: 'You said no.' };

type Props = { processId: string; processName: string; source: Asked };

export function ConsentRequest({ processId, processName, source: { id, name, addedBy, answer } }: Props) {
  return (
    <section className={`${styles.box} ${styles.ask}`} aria-labelledby={`ask-${id}`}>
      <h2 id={`ask-${id}`}>
        Can {name} be used to map {processName}?
      </h2>
      <p>
        Your words are in it. {addedBy} added it. {SAID[answer]} You can change your mind at any time.
      </p>
      <p>The map is for improving work, not for performance reviews.</p>
      <form action={answerConsent} className={form.actions}>
        <input type="hidden" name="processId" value={processId} />
        <input type="hidden" name="sourceId" value={id} />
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
