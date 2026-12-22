import 'server-only';
import { draftLinks } from '@/lib/draft-links';
import { MAX_QUERY, MIN_QUERY, type SearchResults } from '@/lib/search';
import type { Role } from '@/lib/types';
import { roleFor } from './access';
import { PEOPLE, PROCESSES, type Person, type ProcessRecord } from './sample-data';

/** Steps this role may know about. Viewers see approved maps only. */
export function searchableSteps(record: ProcessRecord, role: Role) {
  if (!record.draft || (role === 'viewer' && record.version?.status !== 'approved')) return [];
  const { rows, steps } = record.draft;
  return steps.map(({ id, name, rowId }) => ({ id, name, team: rows.find((r) => r.id === rowId)!.name }));
}

/** Searches only processes this person can see, and people named on them. */
export function searchFor(person: Person, rawQuery: string, records = PROCESSES): SearchResults {
  const query = rawQuery.trim().slice(0, MAX_QUERY);
  if (query.length < MIN_QUERY) return { query, processes: [], steps: [], people: [] };

  const matches = (text: string) => text.toLowerCase().includes(query.toLowerCase());
  const visible = records.flatMap((record) => {
    const role = roleFor(record, person);
    return role ? [{ record, role }] : [];
  });

  return {
    query,
    processes: visible
      .filter(({ record }) => matches(record.name))
      .map(({ record: { id, name, area } }) => ({ id, name, area })),
    steps: visible
      .flatMap(({ record, role }) =>
        searchableSteps(record, role)
          .filter((step) => matches(step.name))
          .map((step) => ({
            ...step,
            processId: record.id,
            processName: record.name,
            // Viewers don't see drafts.
            href: role === 'viewer' ? `/p/${record.id}` : draftLinks(record.id, false).step(step.id),
          })),
      ),
    people: PEOPLE.filter((p) => matches(p.name) || matches(p.job))
      .map(({ id, name, job }) => ({
        id,
        name,
        job,
        on: visible.flatMap(({ record }) =>
          record.members
            .filter((m) => m.personId === id)
            .map((m) => ({ processId: record.id, processName: record.name, role: m.role })),
        ),
      }))
      .filter((p) => p.on.length > 0),
  };
}
