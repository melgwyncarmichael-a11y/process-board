import 'server-only';
import { type Person, type ProcessRecord, SAMPLE_NOW_TEXT } from './sample-data';
import type { Data } from './store';

/** Moves a process's date and adds a line to the activity, for people who can see its sources. */
export function logChange({ activity }: Data, record: ProcessRecord, by: Pick<Person, 'name'>, text: string, comment?: string) {
  record.updatedAt = SAMPLE_NOW_TEXT;
  activity.unshift({
    id: crypto.randomUUID(),
    processId: record.id,
    actor: by.name,
    text,
    comment,
    evidenceOnly: true,
    at: SAMPLE_NOW_TEXT,
  });
}

/** For the savings numbers. Viewers aren't told, so the process's own date, which they can see, stays the same. */
export function logNumbers({ activity }: Data, record: ProcessRecord, by: Pick<Person, 'name'>) {
  activity.unshift({
    id: crypto.randomUUID(),
    processId: record.id,
    actor: by.name,
    text: `changed the savings numbers of ${record.name}`,
    workersOnly: true,
    at: SAMPLE_NOW_TEXT,
  });
}
