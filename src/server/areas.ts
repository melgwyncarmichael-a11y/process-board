import 'server-only';
import type { AreaRow, Areas } from '@/lib/areas';
import type { Stage } from '@/lib/library';
import { summaryFor } from './access';
import { homeFor } from './home';
import { stageOf } from './library';
import { AREAS, COMPANY, PROCESSES, type Person, type ProcessRecord } from './sample-data';

const STAGES: [Stage['kind'], (n: number) => string][] = [
  ['sources', (n) => `${n} adding sources`],
  ['draft', (n) => `${n} ${n === 1 ? 'draft' : 'drafts'}`],
  ['verify', (n) => `${n} being verified`],
  ['approved', (n) => `${n} approved`],
];

const inStage = (rows: AreaRow[], kind: Stage['kind']) => rows.filter((r) => r.stage.kind === kind).length;

/** The processes this person can open, newest first. */
export function rowsFor(person: Person, records: ProcessRecord[]): AreaRow[] {
  return [...records]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .flatMap((record): AreaRow[] => {
      const p = summaryFor(record, person);
      if (p.access === 'none') return [];
      return [
        {
          id: p.id,
          name: p.name,
          area: p.area,
          stage: stageOf(p),
          sources: p.sources.read + p.sources.onHold,
          openQuestions: p.draft?.openQuestions ?? null,
          owner: p.owner,
        },
      ];
    });
}

/** Such as ['1 draft', '2 approved'], leaving out stages with nothing in them. */
export const stageCounts = (rows: AreaRow[]) =>
  STAGES.flatMap(([kind, label]) => {
    const n = inStage(rows, kind);
    return n > 0 ? [label(n)] : [];
  });

export const openCount = (n: number) => `${n} ${n === 1 ? 'process' : 'processes'} you can open`;

/** Counted from what this person can open, so nothing here hints at a hidden process. */
export function areasFor(person: Person, records = PROCESSES): Areas {
  const rows = rowsFor(person, records);

  return {
    company: COMPANY,
    summary: [
      `${AREAS.length} process areas`,
      openCount(rows.length),
      `${inStage(rows, 'approved')} approved`,
    ].join(' · '),
    cards: AREAS.map(({ name, planned }) => {
      const here = rows.filter((r) => r.area === name);
      // Counts only what this person can open, so going over the plan hints at nothing.
      return {
        name,
        planned: Math.max(planned, here.length),
        open: here.length,
        status: stageCounts(here).join(', ') || 'Nothing you can open yet',
      };
    }),
    rows,
    tasks: homeFor(person, records).tasks,
  };
}
