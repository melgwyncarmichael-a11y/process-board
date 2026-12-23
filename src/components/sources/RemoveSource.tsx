import Link from 'next/link';
import { PageHeading } from '@/components/PageHeading';
import form from '@/components/form/Form.module.css';
import type { SourceRow } from '@/lib/sources';
import { removeSource } from '@/server/source-actions';

export function RemoveSource({ processId, source }: { processId: string; source: SourceRow }) {
  return (
    <>
      <PageHeading title={`Remove ${source.name}?`}>
        <p>It goes for everyone working on this process.</p>
        {source.usedBy &&
          (source.usedInSteps > 0 ? (
            <p>
              {source.usedInSteps === 1 ? '1 step' : `${source.usedInSteps} steps`} in draft {source.usedBy}{' '}
              {source.usedInSteps === 1 ? "uses its words. It'll" : "use its words. They'll"} lose that evidence.
            </p>
          ) : (
            <p>Draft {source.usedBy} already used this source. The draft won&apos;t change.</p>
          ))}
        {source.openQuestions > 0 && (
          <p>
            {source.openQuestions === 1
              ? "1 open question rests on it. It'll go too, with anything people have typed."
              : `${source.openQuestions} open questions rest on it. They'll go too, with anything people have typed.`}
          </p>
        )}
      </PageHeading>
      <form action={removeSource} className={form.actions}>
        <input type="hidden" name="processId" value={processId} />
        <input type="hidden" name="sourceId" value={source.id} />
        <button type="submit" className="btn btn-danger">
          Remove it
        </button>
        <Link href={`/p/${processId}/sources`} className="btn">
          Keep it
        </Link>
      </form>
    </>
  );
}
