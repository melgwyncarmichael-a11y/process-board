import Link from 'next/link';
import form from '@/components/form/Form.module.css';
import { EvidenceList } from '@/components/map/StepEvidence';
import type { DraftLinks } from '@/lib/draft-links';
import type { Differences } from '@/lib/map';
import styles from './Changes.module.css';

type Props = { processId: string; differences: Differences; links: DraftLinks };

export function GuideAndPeople({ processId, differences: { shown, hidden }, links }: Props) {
  return (
    <section className={styles.panel} aria-labelledby="guide">
      <h2 id="guide">The official guide vs. what people say</h2>
      {shown.map(({ step, guide, people }) => (
        <article key={step.id} className={styles.pair} aria-labelledby={`pair-${step.id}`}>
          <h3 id={`pair-${step.id}`}>
            On: <Link href={links.step(step.id)}>{step.name}</Link>
          </h3>
          {[
            { id: `guide-${step.id}`, title: 'The guide says', evidence: guide },
            { id: `people-${step.id}`, title: 'What people say', evidence: people },
          ].map(({ id, title, evidence }) => (
            <div key={id}>
              <p id={id} className={styles.side}>
                {title}
              </p>
              <EvidenceList processId={processId} evidence={[evidence]} labelledBy={id} />
            </div>
          ))}
        </article>
      ))}
      {hidden > 0 && (
        <p className={form.hint}>
          {hidden === 1
            ? "1 difference isn't shown, because a source behind it can't be used now."
            : `${hidden} differences aren't shown, because a source behind them can't be used now.`}
        </p>
      )}
    </section>
  );
}
