import Link from 'next/link';
import { PageHeading } from '@/components/PageHeading';
import form from '@/components/form/Form.module.css';
import type { GoBack as Plan } from '@/lib/map';
import { goBack } from '@/server/go-back';
import styles from './Changes.module.css';

type Props = { processId: string; plan: Extract<Plan, { state: 'yes' }> };

function comingAlong({ open, coming }: Props['plan']): string | undefined {
  if (coming === 0) return undefined;
  const which =
    coming < open ? `${coming} of the ${open} open questions` : open === 1 ? 'The open question' : `All ${open} open questions`;
  return `${which} ${coming === 1 ? 'comes' : 'come'} with it, and so does anything people have typed.`;
}

export function GoBack({ processId, plan }: Props) {
  const { to, makes, returning, aside } = plan;
  const from = makes - 1;
  const lines = [
    comingAlong(plan),
    ...aside.map(({ name, count }) =>
      count === 1
        ? `1 is about “${name}”, which draft ${to} doesn't have. It's set aside until that step is back.`
        : `${count} are about “${name}”, which draft ${to} doesn't have. They're set aside until that step is back.`,
    ),
    returning === 1 && '1 question that was set aside opens again.',
    returning > 1 && `${returning} questions that were set aside open again.`,
  ].filter(Boolean);
  return (
    <>
      <PageHeading title={`Go back to draft ${to}?`}>
        <p>
          This makes draft {makes}, a copy of draft {to}. Draft {from} is kept, so you can go back to it the same way.
        </p>
      </PageHeading>
      {lines.length > 0 && (
        <ul className={styles.plan}>
          {lines.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      )}
      <form action={goBack} className={form.actions}>
        <input type="hidden" name="processId" value={processId} />
        <input type="hidden" name="from" value={from} />
        <button type="submit" className="btn btn-primary">
          Go back to draft {to}
        </button>
        <Link href={`/p/${processId}/draft?compare=${to}`} className="btn">
          Keep draft {from}
        </Link>
      </form>
    </>
  );
}
