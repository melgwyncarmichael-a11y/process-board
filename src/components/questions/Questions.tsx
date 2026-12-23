import type { ReactNode } from 'react';
import form from '@/components/form/Form.module.css';
import type { DraftLinks } from '@/lib/draft-links';
import type { AnsweredQuestion, QuestionsView } from '@/lib/questions';
import { changeAnswer } from '@/server/question-actions';
import { QuestionCard, Top } from './QuestionCard';
import { QuestionFocus } from './QuestionFocus';
import styles from './Questions.module.css';

type Props = {
  processId: string;
  name: string;
  draftNumber: number;
  view: QuestionsView;
  list: boolean;
  links: DraftLinks;
  /** The chosen step, which stays open. */
  chosen?: string;
  /** From the address: the question to pass on, or to answer for someone else. */
  ask?: string;
  answer?: string;
  /** What comes after the open questions. */
  children?: ReactNode;
};

const questions = (n: number) => `${n} ${n === 1 ? 'question' : 'questions'}`;

function Answered({ processId, list, links, items }: { processId: string; list: boolean; links: DraftLinks; items: AnsweredQuestion[] }) {
  return (
    <details>
      <summary>
        {questions(items.length)} answered in draft {items[0].draft}
      </summary>
      <div className={styles.answered}>
        {items.map((q) => (
          <article key={q.id} className={styles.card} aria-labelledby={`done-${q.id}`}>
            <Top kind={q.kind} step={q.step} links={links} />
            <h3 id={`done-${q.id}`}>{q.ask ?? "The question can't be shown now."}</h3>
            <p className={styles.words}>{q.text}</p>
            <div className={`${form.hint} ${styles.by}`}>
              <span>
                {q.by}, {q.at}
              </span>
              {q.canChange && (
                <form action={changeAnswer}>
                  <input type="hidden" name="processId" value={processId} />
                  <input type="hidden" name="questionId" value={q.id} />
                  <input type="hidden" name="list" value={list ? '1' : ''} />
                  <button type="submit" className={styles.textButton}>
                    Change my answer <span className="visually-hidden">about {q.step.name}</span>
                  </button>
                </form>
              )}
            </div>
          </article>
        ))}
      </div>
    </details>
  );
}

export function Questions({ processId, name, draftNumber, view: { open, paused, answered }, list, links, chosen, ask, answer, children }: Props) {
  const mine = open.filter((q) => q.isMine).length;
  const drafts = [...new Set(answered.map((q) => q.draft))].sort((a, b) => b - a);
  const none = open.length === 0 && paused === 0;
  // Only answers about this draft are waiting for the next one.
  const waiting = answered.some((q) => q.draft === draftNumber);
  return (
    <section className={styles.section} aria-labelledby="questions">
      <div>
        <h2 id="questions" tabIndex={-1}>
          The AI&apos;s questions{open.length > 0 && ` (${open.length} open)`}
        </h2>
        {none && (
          <p>{waiting ? 'No questions left. The answers go into the next draft.' : 'The AI has no questions about this draft.'}</p>
        )}
        {open.some((q) => q.canAnswer) && (
          <p className={form.hint}>
            {mine > 0 && `${mine} ${mine === 1 ? 'is' : 'are'} for you. `}People working on {name} see your answers and
            your name.
          </p>
        )}
        {paused > 0 && (
          <p>
            {questions(paused)} {paused === 1 ? 'is' : 'are'} paused, because a source{' '}
            {paused === 1 ? 'it rests' : 'they rest'} on can&apos;t be used now.
          </p>
        )}
      </div>
      {open.map((q) => (
        <QuestionCard
          key={q.id}
          processId={processId}
          processName={name}
          question={q}
          list={list}
          links={links}
          chosen={chosen}
          asking={ask === q.id}
          answering={answer === q.id}
        />
      ))}
      {children}
      {drafts.map((draft) => (
        <Answered key={draft} processId={processId} list={list} links={links} items={answered.filter((q) => q.draft === draft)} />
      ))}
      <QuestionFocus state={open.map((q) => `${q.id} ${q.for}`).join()} opened={ask ?? answer} />
    </section>
  );
}
