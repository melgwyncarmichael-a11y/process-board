import Link from 'next/link';
import { PageHeading } from '@/components/PageHeading';
import { ProcessMap } from '@/components/map/ProcessMap';
import { StepsList } from '@/components/map/StepsList';
import { ViewSwitch } from '@/components/map/ViewSwitch';
import { type PlainDraft, changeTags, changesBetween } from '@/lib/changes';
import type { DraftLinks } from '@/lib/draft-links';
import type { DraftMap, GoBack } from '@/lib/map';
import styles from './Changes.module.css';
import { ChangeList } from './WhatChanged';

type Props = {
  processId: string;
  name: string;
  draft: DraftMap;
  previous: PlainDraft;
  goBack: GoBack | null;
  list: boolean;
  links: DraftLinks;
};

/** Without questions or confidence, so that only what changed is marked. */
const plainMap = (draft: PlainDraft): DraftMap => ({
  ...draft,
  steps: draft.steps.map(({ id, name, rowId }) => ({
    id,
    name,
    rowId,
    hasQuestion: false,
    evidence: [],
    confidence: { level: 'normal' },
    answers: [],
  })),
});

/** Such as "1 new step, 2 changed and 1 gone." */
function summary(count: Record<'added' | 'changed' | 'removed', number>, number: number): string {
  const { added, changed, removed } = count;
  const parts = [added > 0 && `${added} new`, changed > 0 && `${changed} changed`, removed > 0 && `${removed} gone`].filter(
    (p) => typeof p === 'string',
  );
  if (parts.length === 0) return '';
  const first = added || changed || removed;
  parts[0] = parts[0].replace(/^(\d+) (\w+)$/, first === 1 ? '$1 $2 step' : '$1 $2 steps');
  const last = parts.pop();
  const marks = [added > 0 && '“New”', changed > 0 && '“Changed”'].filter(Boolean);
  return [
    `${parts.length > 0 ? `${parts.join(', ')} and ${last}` : last}.`,
    marks.length > 0 && `${marks.join(' and ')} ${marks.length > 1 ? 'mark' : 'marks'} them on draft ${number}.`,
  ]
    .filter(Boolean)
    .join(' ');
}

export function CompareDrafts({ processId, name, draft, previous, goBack, list, links }: Props) {
  const changes = changesBetween(previous, draft);
  const steps = (kind: string) => new Set(changes.filter((c) => c.kind === kind).map((c) => c.stepId)).size;
  const Steps = list ? StepsList : ProcessMap;
  return (
    <>
      <PageHeading
        title={`${name}: draft ${previous.number} and draft ${draft.number}`}
        action={
          <div className={styles.buttons}>
            <Link href={links.view(list)} className="btn">
              Back to draft {draft.number}
            </Link>
            <ViewSwitch list={list} href={(asList) => links.compare(previous.number, asList)} />
          </div>
        }
      >
        <p>{summary({ added: steps('added'), changed: steps('changed'), removed: steps('removed') }, draft.number)}</p>
      </PageHeading>
      <ChangeList changes={changes} links={links} number={draft.number} />
      <div className={styles.draft}>
        <h2>Draft {draft.number}, now</h2>
        <Steps draft={plainMap(draft)} links={links} compared={{ tags: changeTags(changes) }} />
      </div>
      <div className={styles.draft}>
        <h2>Draft {previous.number}</h2>
        <Steps draft={plainMap(previous)} compared={{ tags: {} }} />
        {goBack?.state === 'yes' && (
          <Link href={`/p/${processId}/draft/back`} className="btn">
            Go back to draft {previous.number}
          </Link>
        )}
        {goBack && goBack.state !== 'yes' && <NotNow plan={goBack} />}
      </div>
    </>
  );
}

export const NotNow = ({ plan }: { plan: Exclude<GoBack, { state: 'yes' }> }) => (
  <p>
    You can&apos;t go back to draft {plan.to} while{' '}
    {plan.state === 'being_made' ? `the AI is making draft ${plan.makes}` : `version ${plan.version} is being verified`}.
  </p>
);
