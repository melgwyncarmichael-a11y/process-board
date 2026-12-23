import Link from 'next/link';
import type { Change } from '@/lib/changes';
import type { DraftLinks } from '@/lib/draft-links';
import styles from './Changes.module.css';

type Props = { changes: Change[]; links: DraftLinks; number: number };

/** One sentence for each change. Steps that have gone have nothing to open. */
export function ChangeList({ changes, links, number }: Props) {
  if (changes.length === 0) return <p>Nothing changed on the map.</p>;
  return (
    <ul className={styles.changes} aria-label={`What changed in draft ${number}`}>
      {changes.map(({ kind, stepId, name, before, after }, i) => (
        <li key={i}>
          {before}
          {kind === 'removed' ? name : <Link href={links.step(stepId)}>{name}</Link>}
          {after}
        </li>
      ))}
    </ul>
  );
}

/** answers: how many went into this draft. */
export function WhatChanged({ answers, ...props }: Props & { answers: number }) {
  return (
    <section className={styles.panel} aria-labelledby="changed">
      <h2 id="changed">What changed in draft {props.number}</h2>
      <ChangeList {...props} />
      {answers > 0 && (
        <p>
          {answers === 1
            ? "1 answer went into it. It's on its step."
            : `${answers} answers went into it. They're on their steps.`}
        </p>
      )}
    </section>
  );
}
