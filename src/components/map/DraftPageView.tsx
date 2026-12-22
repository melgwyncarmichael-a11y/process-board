import Link from 'next/link';
import { ICONS, ICON_SIZE } from '@/components/icons';
import { PageHeading } from '@/components/PageHeading';
import { type DraftMap, type DraftView, isSlow } from '@/lib/map';
import { Questions } from '@/components/questions/Questions';
import { MoveFocus } from './MoveFocus';
import { ProcessMap } from './ProcessMap';
import { StepBox } from './StepBox';
import { StepsList } from './StepsList';
import { type DraftLinks, draftLinks } from '@/lib/draft-links';
import styles from './Map.module.css';

type Props = { processId: string; name: string; view: DraftView; list?: boolean; step?: string; ask?: string; answer?: string };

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

function ViewSwitch({ list, step, links }: { list: boolean; step?: string; links: DraftLinks }) {
  const views = [
    { name: 'Map', asList: false, Icon: ICONS.map },
    { name: 'Steps list', asList: true, Icon: ICONS.stepsList },
  ];
  return (
    <nav aria-label="View" className={styles.switch}>
      {views.map(({ name, asList, Icon }) => (
        <Link
          key={name}
          href={links.view(asList, step)}
          className={`btn ${asList === list ? 'btn-primary' : ''}`}
          aria-current={asList === list ? 'true' : undefined}
        >
          <Icon size={ICON_SIZE.button} />
          {name}
        </Link>
      ))}
    </nav>
  );
}

export function DraftPageView({ processId, name, view, list = false, step, ask, answer }: Props) {
  if (!view.canSee) {
    return (
      <PageHeading title={`${name}: draft`}>
        <p>
          Drafts are for people working on this process. You&apos;ll see the map here once a version is approved.
        </p>
      </PageHeading>
    );
  }
  if (!view.draft) {
    return (
      <PageHeading title={`${name}: no draft yet`}>
        <p>The AI drafts the map from your sources.</p>
        <p>
          <Link href={`/p/${processId}/sources`}>Go to Sources</Link>
        </p>
      </PageHeading>
    );
  }
  const { draft, questions } = view;
  const links = draftLinks(processId, list);
  const chosen = draft.steps.find((s) => s.id === step)?.id;
  const Steps = list ? StepsList : ProcessMap;
  return (
    <>
      <PageHeading
        title={`${name}, draft ${draft.number}`}
        action={<ViewSwitch list={list} step={chosen} links={links} />}
      >
        <p>{summary(draft)}</p>
      </PageHeading>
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
      />
    </>
  );
}
