import Link from 'next/link';
import { Fragment } from 'react';
import { type DraftMap, around } from '@/lib/map';
import form from '@/components/form/Form.module.css';
import type { DraftLinks } from '@/lib/draft-links';
import styles from './Map.module.css';
import { ConfidenceTag } from './ConfidenceTag';
import { Neighbours } from './Neighbours';
import { EvidenceList } from './StepEvidence';

type Props = { processId: string; draft: DraftMap; id: string; list: boolean; links: DraftLinks; questionId?: string };

export function StepBox({ processId, draft, id, list, links, questionId }: Props) {
  const step = draft.steps.find((s) => s.id === id)!;
  const row = draft.rows.find((r) => r.id === step.rowId)!;
  const answers = [
    { id: 'used', title: 'Answers this draft used', list: step.answers.filter((a) => a.used) },
    { id: 'answers', title: 'Answers for the next draft', list: step.answers.filter((a) => !a.used) },
  ].filter((a) => a.list.length > 0);
  const { after, backFrom, then, backTo } = around(draft, id);
  return (
    <section className={styles.box} aria-labelledby="step">
      <h2 id="step" tabIndex={-1}>
        {step.name}
      </h2>
      <p>
        {row.name}
        {row.outside && ', outside company'}
      </p>
      {step.confidence.level !== 'normal' && (
        <>
          <ConfidenceTag level={step.confidence.level} />
          <p>{step.confidence.why}</p>
        </>
      )}
      {questionId && (
        <p>
          <Link href={links.question(questionId, id)} className={styles.slow}>
            The AI has a question about this step.
          </Link>
        </p>
      )}
      {after.length === 0 && <p>Starts the process.</p>}
      <Neighbours label="Comes after" list={after} links={links} />
      <Neighbours label="Can come back from" list={backFrom} links={links} />
      <Neighbours label="Then" list={then} links={links} />
      <Neighbours label="Can go back to" list={backTo} links={links} />
      {then.length === 0 && <p>Last step.</p>}
      <h3 id="evidence">Where this came from</h3>
      <EvidenceList processId={processId} evidence={step.evidence} labelledBy="evidence" />
      {answers.map(({ id: key, title, list: given }) => (
        <Fragment key={key}>
          <h3 id={key}>{title}</h3>
          <ul className={styles.evidence} aria-labelledby={key}>
            {given.map((a, i) => (
              <li key={i}>
                <p className={styles.words}>“{a.text}”</p>{' '}
                <p className={form.hint}>
                  {a.by}, {a.at}
                </p>
              </li>
            ))}
          </ul>
        </Fragment>
      ))}
      <p>
        <Link href={links.back(id)}>Back to the {list ? 'list' : 'map'}</Link>
      </p>
    </section>
  );
}
