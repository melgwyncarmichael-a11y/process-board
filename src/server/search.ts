import 'server-only';
import { MAX_QUERY, MIN_QUERY, type SearchResults } from '@/lib/search';
import { roleFor } from './access';
import { PEOPLE, PROCESSES, type Person } from './sample-data';

/** Searches only processes this person can see, and people named on them. */
export function searchFor(person: Person, rawQuery: string): SearchResults {
  const query = rawQuery.trim().slice(0, MAX_QUERY);
  if (query.length < MIN_QUERY) return { query, processes: [], steps: [], people: [] };

  const matches = (text: string) => text.toLowerCase().includes(query.toLowerCase());
  const visible = PROCESSES.flatMap((record) => {
    const role = roleFor(record, person);
    return role ? [{ record, role }] : [];
  });

  return {
    query,
    processes: visible
      .filter(({ record }) => matches(record.name))
      .map(({ record: { id, name, area } }) => ({ id, name, area })),
    steps: visible
      // Viewers see approved maps only.
      .filter(({ record, role }) => role !== 'viewer' || record.version?.status === 'approved')
      .flatMap(({ record }) =>
        (record.steps ?? [])
          .filter((step) => matches(step.name))
          .map((step) => ({ ...step, processId: record.id, processName: record.name })),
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
