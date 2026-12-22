import Link from 'next/link';
import { ICONS, ICON_SIZE } from '@/components/icons';
import form from '@/components/form/Form.module.css';
import { EvidenceList } from '@/components/map/StepEvidence';
import type { DraftLinks } from '@/lib/draft-links';
import { KINDS, type OpenQuestion, type QuestionKind } from '@/lib/questions';
import { answerCompany } from '@/server/question-actions';
import { AnswerBox } from './AnswerBox';
import { PassOn } from './PassOn';
import styles from './Questions.module.css';

type TopProps = { kind: QuestionKind; step: { id: string; name: string }; who?: string; links: DraftLinks };

export function Top({ kind, step, who, links }: TopProps) {
  const Icon = kind === 'pushback' ? ICONS.pushBack : ICONS.gap;
  return (
    <div className={styles.top}>
      <span className={styles.kind}>
        <Icon size={ICON_SIZE.chip} />
        {KINDS[kind]}
      </span>{' '}
      <span>
        On: <Link href={links.step(step.id)}>{step.name}</Link>
      </span>{' '}
      {who && <span>For {who}</span>}
    </div>
  );
}

type Props = {
  processId: string;
  processName: string;
  question: OpenQuestion;
  list: boolean;
  links: DraftLinks;
  chosen?: string;
  asking: boolean;
  answering: boolean;
};

export function QuestionCard({ processId, processName, question: q, list, links, chosen, asking, answering }: Props) {
  const mayAsk = q.canAsk.length > 0;
  const askHref = mayAsk ? links.question(q.id, chosen, 'ask') : undefined;
  const showBox = q.isMine || answering || q.unsent;
  return (
    <article className={`${styles.card} ${q.kind === 'pushback' ? styles.push : ''}`} aria-labelledby={`q-${q.id}`}>
      <Top kind={q.kind} step={q.step} who={q.isMine ? undefined : q.for} links={links} />
      <h3 id={`q-${q.id}`} tabIndex={-1}>
        {q.ask}
      </h3>
      <p id={`because-${q.id}`} className={form.hint}>
        <b>Because</b>
      </p>
      <EvidenceList processId={processId} evidence={q.because} labelledBy={`because-${q.id}`} />
      {q.canAnswer &&
        (q.kind === 'company' ? (
          <form action={answerCompany} className={form.actions}>
            <input type="hidden" name="processId" value={processId} />
            <input type="hidden" name="questionId" value={q.id} />
            <input type="hidden" name="list" value={list ? '1' : ''} />
            <button type="submit" name="answer" value="yes" className="btn btn-primary">
              Yes, add it
            </button>
            <button type="submit" name="answer" value="no" className="btn">
              No, it&apos;s one of our teams
            </button>
          </form>
        ) : asking && mayAsk ? (
          <PassOn
            processId={processId}
            processName={processName}
            list={list}
            id={q.id}
            people={q.canAsk}
            backHref={links.question(q.id, chosen)}
          />
        ) : showBox ? (
          <AnswerBox processId={processId} list={list} question={{ id: q.id, unsent: q.unsent }} askHref={askHref} />
        ) : (
          <div className={form.actions}>
            <Link href={links.question(q.id, chosen, 'answer')} className="btn">
              Answer it yourself
            </Link>
            {askHref && (
              <Link href={askHref} className="btn">
                Ask someone else
              </Link>
            )}
          </div>
        ))}
    </article>
  );
}
