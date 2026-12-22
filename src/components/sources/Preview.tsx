import Link from 'next/link';
import areas from '@/components/areas/Areas.module.css';
import form from '@/components/form/Form.module.css';
import { PRIVATE, PRIVATE_KINDS, sentenceCase } from '@/lib/privacy';
import type { SourceRow } from '@/lib/sources';
import { hideFromAi } from '@/server/privacy-actions';
import styles from './Sources.module.css';

function noPreview({ status, personal }: SourceRow): string {
  if (status === 'on_hold' && personal.hidden === 'Not read yet') return 'Nothing is read until everyone has agreed.';
  if (status === 'refused') return "This source isn't used, so there is nothing to preview.";
  if (status === 'transcribing') return 'Nothing to preview until the transcript is ready.';
  return "This version doesn't open files you add, so there is nothing to preview.";
}

/** What the AI would see from one source, and what is hidden from it. */
export function Preview({ processId, source }: { processId: string; source?: SourceRow }) {
  return (
    <section id="preview" className={`${areas.needs} ${styles.panel}`} aria-labelledby="preview-heading">
      <h2 id="preview-heading">Before the AI reads anything</h2>
      {source ? (
        <>
          <p>
            What the AI will see from <b>{source.name}</b>:
          </p>
          {source.preview ? (
            <div className={styles.excerpt}>
              {source.preview.map((line, i) => (
                <p key={i}>
                  {line.map((part, n) =>
                    typeof part === 'string' ? (
                      part
                    ) : (
                      <span key={n} className={part.visible ? styles.shown : styles.hidden}>
                        {part.label}
                        {part.visible ? ', visible to the AI' : <span className="visually-hidden">, hidden</span>}
                      </span>
                    ),
                  )}
                </p>
              ))}
            </div>
          ) : (
            <p className={form.hint}>{noPreview(source)}</p>
          )}
          <ul className={styles.settings}>
            {PRIVATE_KINDS.map((what) => {
              const shown = source.visible[what];
              return (
                <li key={what}>
                  <span>{sentenceCase(PRIVATE[what])}</span>{' '}
                  <span className={styles.setting}>
                    <b className={shown && styles.held}>{shown ? 'Visible to the AI' : 'Hidden'}</b>{' '}
                    {source.canManage &&
                      (shown ? (
                        <form action={hideFromAi}>
                          <input type="hidden" name="processId" value={processId} />
                          <input type="hidden" name="sourceId" value={source.id} />
                          <input type="hidden" name="what" value={what} />
                          <button type="submit" className={styles.textButton}>
                            Hide again <span className="visually-hidden">{PRIVATE[what]}</span>
                          </button>
                        </form>
                      ) : (
                        <Link href={`/p/${processId}/sources/${source.id}/show?what=${what}`} className={styles.link}>
                          Turn off… <span className="visually-hidden">{PRIVATE[what]}</span>
                        </Link>
                      ))}
                  </span>
                  {shown && (
                    <p className={form.hint}>
                      Turned off by {shown.by}: “{shown.reason}”
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <p>Add a source to see what the AI would see.</p>
      )}
    </section>
  );
}
