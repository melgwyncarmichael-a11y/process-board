import 'server-only';
import type { AreaRow, Areas } from '@/lib/areas';
import type { Stage } from '@/lib/library';
import { summaryFor } from './access';
import { homeFor } from './home';
import { stageOf } from './library';
import { AREAS, COMPANY, PROCESSES, type Person } from './sample-data';

const STAGES: [Stage['kind'], (n: number) => string][] = [
  ['sources', (n) => `${n} adding sources`],
  ['draft', (n) => `${n} ${n === 1 ? 'draft' : 'drafts'}`],
  ['verify', (n) => `${n} being verified`],
  ['approved', (n) => `${n} approved`],
];

const inStage = (rows: AreaRow[], kind: Stage['kind']) => rows.filter((r) => r.stage.kind === kind).length;

/** Counted from what this person can open, so nothing here hints at a hidden process. */
export function areasFor(person: Person, records = PROCESSES): Areas {
  const rows = [...records]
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

  return {
    company: COMPANY,
    summary: [
      `${AREAS.length} process areas`,
      `${rows.length} ${rows.length === 1 ? 'process' : 'processes'} you can open`,
      `${inStage(rows, 'approved')} approved`,
    ].join(' · '),
    cards: AREAS.map(({ name, planned }) => {
      const here = rows.filter((r) => r.area === name);
      const stages = STAGES.flatMap(([kind, label]) => {
        const n = inStage(here, kind);
        return n > 0 ? [label(n)] : [];
      });
      // Counts only what this person can open, so going over the plan hints at nothing.
      return { name, planned: Math.max(planned, here.length), open: here.length, status: stages.join(', ') || 'Nothing you can open yet' };
    }),
    rows,
    tasks: homeFor(person, records).tasks,
  };
}
