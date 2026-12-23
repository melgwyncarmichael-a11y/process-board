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
