import Link from 'next/link';
import { PageHeading } from '@/components/PageHeading';
import { type DraftMap, type DraftView, isSlow } from '@/lib/map';
import { CompareDrafts } from '@/components/changes/CompareDrafts';
import { GuideAndPeople } from '@/components/changes/GuideAndPeople';
import { WhatChanged } from '@/components/changes/WhatChanged';
import changes from '@/components/changes/Changes.module.css';
import { InTheMaking } from '@/components/drafting/InTheMaking';
import { MakeDraft } from '@/components/drafting/MakeDraft';
import { Questions } from '@/components/questions/Questions';
import { AiLimits } from './AiLimits';
import { MoveFocus } from './MoveFocus';
import { ProcessMap } from './ProcessMap';
import { StepBox } from './StepBox';
import { StepsList } from './StepsList';
import { ViewSwitch } from './ViewSwitch';
import { changesBetween } from '@/lib/changes';
import { draftLinks } from '@/lib/draft-links';
import styles from './Map.module.css';

type Props = {
  processId: string;
  name: string;
  view: DraftView;
  list?: boolean;
  step?: string;
  ask?: string;
  answer?: string;
  /** From the address: the number of the draft to compare with. */
  compare?: string;
};

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** How big it is, and what its marks mean, if it has any. */
function summary({ rows, steps, arrows }: DraftMap): string {
  const outside = rows.filter((r) => r.outside).length;
  const who = [count(rows.length - outside, 'team', 'teams')];
  if (outside > 0) who.push(count(outside, 'outside company', 'outside companies'));
  return [
    `${count(steps.length, 'step', 'steps')} · ${who.join(' and ')}.`,
    arrows.some(isSlow) && 'Red lines wait a day or more.',
    steps.some((s) => s.hasQuestion) && 'A red ? is a step the AI still has questions about.',
    steps.some((s) => s.confidence.level === 'low') && '“Low confidence” marks a step the AI is less sure about.',
    steps.some((s) => s.confidence.level === 'none') && "“No evidence” marks a step whose sources can't be used now.",
  ]
    .filter(Boolean)
    .join(' ');
}

export function DraftPageView({ processId, name, view, list = false, step, ask, answer, compare }: Props) {
  if (!view.canSee) {
    return (
      <PageHeading title={`${name}: draft`}>
        <p>
          Drafts are for people working on this process. You&apos;ll see the map here once a version is approved.
        </p>
      </PageHeading>
    );
  }
  const { drafting } = view;
  const inTheMaking = <InTheMaking processId={processId} view={drafting} list={list} />;
  const start =
    drafting && drafting.state !== 'working' && drafting.state !== 'failed' ? (
      <MakeDraft processId={processId} view={drafting} list={list} />
    ) : null;
  if (!view.draft) {
    return (
      <>
        <PageHeading title={`${name}: no draft yet`}>
          <p>The AI drafts the map from your sources.</p>
          <p>
            <Link href={`/p/${processId}/sources`}>Go to Sources</Link>
          </p>
        </PageHeading>
        {inTheMaking}
        {start}
      </>
    );
  }
  const { draft, questions, previous, copyOf, differences, limits, answersUsed, goBack } = view;
  const links = draftLinks(processId, list);
  if (previous && compare === String(previous.number)) {
    return <CompareDrafts {...{ processId, name, draft, previous, goBack, list, links }} />;
  }
  const chosen = draft.steps.find((s) => s.id === step)?.id;
  const hasPairs = differences.shown.length + differences.hidden > 0;
  const Steps = list ? StepsList : ProcessMap;
  return (
    <>
      <PageHeading
        title={`${name}, draft ${draft.number}`}
        action={
          <div className={changes.buttons}>
            {previous && (
              <Link href={links.compare(previous.number)} className="btn">
                Compare with draft {previous.number}
              </Link>
            )}
            <Link href={`/p/${processId}/savings`} className="btn">
              Savings
            </Link>
            <ViewSwitch list={list} href={(asList) => links.view(asList, chosen)} />
          </div>
        }
      >
        <p>{summary(draft)}</p>
        {copyOf && (
          <p>
            A copy of draft {copyOf.number}. {copyOf.by} went back to it on {copyOf.at}.
          </p>
        )}
      </PageHeading>
      {inTheMaking}
      <Steps draft={draft} chosen={chosen} links={links} />
      {chosen && (
        <StepBox
          processId={processId}
          draft={draft}
          id={chosen}
          list={list}
          links={links}
          questionId={questions.open.find((q) => q.step.id === chosen)?.id}
        />
      )}
      <MoveFocus step={chosen} />
      {/* After MoveFocus, so that opening a question wins. */}
      <div className={changes.columns}>
        <Questions
          processId={processId}
          name={name}
          draftNumber={draft.number}
          view={questions}
          list={list}
          links={links}
          chosen={chosen}
          ask={ask}
          answer={answer}
        >
          {start}
        </Questions>
        <div className={changes.aside}>
          {previous && (
            <WhatChanged
              changes={changesBetween(previous, draft)}
              links={links}
              number={draft.number}
              answers={answersUsed}
            />
          )}
          <AiLimits processId={processId} limits={limits} links={links} />
          {hasPairs && <GuideAndPeople processId={processId} differences={differences} links={links} />}
        </div>
      </div>
    </>
  );
}
