import Link from 'next/link';
import form from '@/components/form/Form.module.css';
import type { DraftingView } from '@/lib/drafting';
import { keepDraft, retryDraft } from '@/server/draft-actions';
import styles from './Drafting.module.css';
import { SendOnce } from './SendOnce';
import { StartFocus } from './StartFocus';

type Props = { processId: string; view: DraftingView | null; list?: boolean };

function Working({ processId, view }: { processId: string; view: Extract<DraftingView, { state: 'working' }> }) {
  const { makes, percent, reading } = view;
  return (
    <section className={`${styles.box} ${styles.working}`} aria-labelledby="making">
      <h2 id="making" tabIndex={-1}>
        The AI is making draft {makes}
      </h2>
      <div
        role="progressbar"
        aria-labelledby="making"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className={styles.bar}
      >
        <span style={{ width: `${percent}%` }} />
      </div>
      <p>
        {reading
          ? `Reading ${reading.name ?? 'the sources'}, ${reading.at} of ${reading.of} ${reading.of === 1 ? 'source' : 'sources'}.`
          : 'Drawing the map.'}
      </p>
      <p className={styles.note}>
        {makes === 1
          ? 'You can leave this page.'
          : `You can leave this page, or keep answering. New answers wait for draft ${makes + 1}.`}
      </p>
      <noscript>
        <a href={`/p/${processId}/draft`}>Check again</a>
      </noscript>
      <StartFocus id="making" />
    </section>
  );
}

function Failed({ processId, view: { makes, job }, list }: { processId: string; view: Extract<DraftingView, { state: 'failed' }>; list: boolean }) {
  const first = makes === 1;
  const fields = (
    <>
      <input type="hidden" name="processId" value={processId} />
      <input type="hidden" name="job" value={job} />
      <input type="hidden" name="list" value={list ? '1' : ''} />
    </>
  );
  return (
    <section className={`${styles.box} ${styles.failed}`} aria-labelledby="failed">
      <h2 id="failed">Draft {makes} didn&apos;t finish</h2>
      <p>
        The AI stopped partway.{' '}
        {first ? "The sources haven't changed." : `Every answer is saved, and draft ${makes - 1} hasn't changed.`}
      </p>
      {job && (
        <>
          <div className={form.actions}>
            <form action={retryDraft}>
              {fields}
              <SendOnce>Try again</SendOnce>
            </form>
            <form action={keepDraft}>
              {fields}
              <button type="submit" className="btn">
                {first ? 'Not now' : `Keep draft ${makes - 1}`}
              </button>
            </form>
          </div>
          <p className={form.hint}>
            Still failing? The usual reason is a very long source. Remove the longest one on{' '}
            <Link href={`/p/${processId}/sources`}>Sources</Link> and try again.
          </p>
        </>
      )}
    </section>
  );
}

/** A draft being made, or one that failed. Nothing otherwise. */
export function InTheMaking({ processId, view, list = false }: Props) {
  if (view?.state === 'working') return <Working processId={processId} view={view} />;
  if (view?.state === 'failed') return <Failed processId={processId} view={view} list={list} />;
  return null;
}
