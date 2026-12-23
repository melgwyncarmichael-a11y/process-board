import Link from 'next/link';
import changes from '@/components/changes/Changes.module.css';
import type { DraftLinks } from '@/lib/draft-links';
import type { AiLimits as Limits } from '@/lib/map';
import type { SourceKind } from '@/lib/sources';
import styles from './Map.module.css';

const KIND: Record<SourceKind, [one: string, many: string]> = {
  chat: ['chat', 'chats'],
  email: ['email', 'emails'],
  document: ['document', 'documents'],
  screenshot: ['screenshot', 'screenshots'],
  audio: ['voice note', 'voice notes'],
  tickets: ['ticket export', 'ticket exports'],
};
const WHY = {
  on_hold: 'on hold',
  refused: 'someone said no',
  transcribing: 'still being turned into text',
  ready: 'not read yet',
} satisfies Record<Limits['notRead'][number]['why'], string>;
const list = new Intl.ListFormat('en-GB', { type: 'conjunction' });

type Props = { processId: string; limits: Limits; links: DraftLinks };

export function AiLimits({ processId, limits: { read, notRead, lost, check }, links }: Props) {
  const total = read.reduce((sum, r) => sum + r.count, 0);
  const kinds = list.format(read.map(({ kind, count }) => `${count} ${KIND[kind][count === 1 ? 0 : 1]}`));
  return (
    <section className={`${changes.panel} ${styles.limits}`} aria-labelledby="limits">
      <h2 id="limits">What the AI can and can&apos;t see</h2>
      <h3>It read</h3>
      <p>
        {total === 0
          ? 'No sources that can be used now.'
          : `${total} ${total === 1 ? 'source' : 'sources'}: ${kinds}.`}{' '}
        <Link href={`/p/${processId}/sources`}>See the sources</Link>
      </p>
      {lost > 0 && (
        <p>
          {lost === 1
            ? "1 source it read can't be used now, so its words are hidden."
            : `${lost} sources it read can't be used now, so their words are hidden.`}
        </p>
      )}
      {notRead.length > 0 && (
        <>
          <h3>It didn&apos;t read</h3>
          <ul>
            {notRead.map(({ id, name, why }) => (
              <li key={id}>
                {name}, {WHY[why]}
              </li>
            ))}
          </ul>
        </>
      )}
      <h3>It can&apos;t see</h3>
      <p>
        Your systems, contracts, or anything not added here. It maps what people describe, not what systems record.
      </p>
      <p>Names, pay and phone numbers are hidden from it, unless someone chose to show them.</p>
      {check.length > 0 && (
        <>
          <h3>Check these steps</h3>
          <ul>
            {check.map(({ id, name, why }) => (
              <li key={id}>
                <Link href={links.step(id)}>{name}</Link>: {why}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
