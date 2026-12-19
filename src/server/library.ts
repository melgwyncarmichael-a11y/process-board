import 'server-only';
import { type Library, type LibraryRow, SHOW, type Show, type Stage } from '@/lib/library';
import { MAX_QUERY } from '@/lib/search';
import type { GrantedProcess } from '@/lib/types';
import { dayLabel } from '@/lib/when';
import { summaryFor } from './access';
import { tasksOn } from './home';
import { PROCESSES, type Person, type ProcessRecord, SAMPLE_NOW } from './sample-data';
import { searchableSteps } from './search';

const REVIEW_TASKS = ['verify', 'approve', 'answer'];

export function stageOf({ draft, version }: GrantedProcess): Stage {
  if (version?.status === 'approved') return { kind: 'approved', label: `Approved · v${version.number}` };
  if (version) return { kind: 'verify', label: `Verify · v${version.number}` };
  return draft ? { kind: 'draft', label: `Draft ${draft.number}` } : { kind: 'sources', label: 'Sources' };
}

function seenBy({ level, teams }: ProcessRecord): string {
  if (level === 'open') return 'Open to all staff';
  return level === 'team' ? `Team: ${teams.join(', ')}` : 'Restricted';
}

/** A row, with what it may be found by. Both hold only what this person may know. */
type Entry = { row: LibraryRow; shows: Show[]; words: string[]; updatedAt: string };

function entryFor(record: ProcessRecord, person: Person): Entry {
  const process = summaryFor(record, person);
  const { id, name, level, updatedAt } = record;
  const restricted: Show[] = level === 'restricted' ? ['restricted'] : [];
  if (process.access === 'none') {
    return { row: { access: 'none', id, name, level }, shows: ['all', ...restricted], words: [name], updatedAt: '' };
  }

  const { area, role, owner } = process;
  const stage = stageOf(process);
  const shows: Show[] = ['all', ...restricted];
  if (role !== 'viewer') shows.push('yours');
  if (stage.kind === 'approved') shows.push('approved');
  if (tasksOn({ record, process }, person, SAMPLE_NOW).some((t) => REVIEW_TASKS.includes(t.kind))) shows.push('review');

  return {
    row: {
      access: 'granted',
      id,
      name,
      area,
      stage,
      level,
      seenBy: seenBy(record),
      role,
      owner,
      updated: dayLabel(updatedAt, SAMPLE_NOW),
    },
    shows,
    words: [name, owner, ...searchableSteps(record, role).map((s) => s.name)],
    updatedAt,
  };
}

/** The library for one person. Filtering sees only finished entries, so it can't reveal anything hidden. */
export function libraryFor(
  person: Person,
  raw: { show?: string; area?: string; q?: string },
  records = PROCESSES,
): Library {
  const entries = records.map((record) => entryFor(record, person)).sort(
    // Newest first, then name-only rows (which have no date) from A to Z.
    (a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.row.name.localeCompare(b.row.name),
  );
  const areas = [...new Set(entries.flatMap(({ row }) => (row.access === 'granted' ? [row.area] : [])))].sort();

  const show = SHOW.find((s) => s === raw.show) ?? 'all';
  const area = areas.find((a) => a === raw.area);
  const query = (raw.q ?? '').trim().slice(0, MAX_QUERY);

  const found = entries.filter(
    ({ row, words }) =>
      (!area || (row.access === 'granted' && row.area === area)) &&
      words.some((w) => w.toLowerCase().includes(query.toLowerCase())),
  );
  const showing = (s: Show) => found.filter((e) => e.shows.includes(s));

  return {
    filters: { show, area, query },
    areas,
    counts: {
      all: showing('all').length,
      yours: showing('yours').length,
      review: showing('review').length,
      approved: showing('approved').length,
      restricted: showing('restricted').length,
    },
    rows: showing(show).map((e) => e.row),
  };
}
