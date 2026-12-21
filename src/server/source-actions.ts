'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  type AddResult,
  MAX_FILES,
  MAX_NOTE,
  type NewSource,
  type PermissionState,
  type SourceProblem,
  TOO_MANY,
  WHOSE,
  checkSource,
  isKind,
  sizeLabel,
  wordsLabel,
} from '@/lib/sources';
import { capabilitiesFor, roleFor } from './access';
import { cleanName, hasVisibleText } from './new-process';
import type { Person, ProcessRecord, SourceRecord } from './sample-data';
import { answerOf, canRemoveSource, colleaguesOn } from './sources';
import { changeData, getData } from './store';
import { getViewer } from './viewer';

// These can be called directly, so each one checks who is asking and trusts nothing it is sent.

/** When someone should have answered by: a week after the sample's "now". */
const ASK_BY = { date: '2026-12-25' };

const canAdd = (record: ProcessRecord | undefined, person: Person): record is ProcessRecord =>
  Boolean(record && roleFor(record, person) && capabilitiesFor(record, person).canAddSources);

const isCount = (value: unknown, least: number): value is number => Number.isSafeInteger(value) && (value as number) >= least;

/** Copies only the fields it knows, or null if they make no sense. */
function readItem(raw: unknown): NewSource | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { name, kind, bytes, words, whose, people } = raw as Record<string, unknown>;
  if (typeof name !== 'string' || !isKind(kind)) return null;
  const from = WHOSE.find((w) => w === whose);
  if (whose !== '' && !from) return null;
  if (!Array.isArray(people) || !people.every((p) => typeof p === 'string')) return null;
  const size = isCount(words, 1) ? { words } : isCount(bytes, 0) ? { bytes } : null;
  const clean = cleanName(name);
  if (!size || !hasVisibleText(clean)) return null;
  return { name: clean, kind, ...size, whose: from ?? '', people: [...new Set(people)] };
}

function consentFor({ whose, people }: NewSource, viewer: Person): SourceRecord['consent'] {
  if (whose === 'nobody') return { type: 'not_needed' };
  if (whose === 'outside') return { type: 'outside' };
  const asked = whose === 'colleagues' ? people : [];
  // Their own words may be in it too. Adding it is their yes.
  return {
    type: 'people',
    people: [
      { personId: viewer.id, answer: 'given' },
      ...asked.map((personId) => ({ personId, answer: 'waiting' as const, due: ASK_BY })),
    ],
  };
}

/** Adds what it can, and says what is wrong with the rest, by its place in the list. */
export async function addSources(processId: string, items: NewSource[], attempt: string): Promise<AddResult> {
  const viewer = await getViewer();
  const { records, attempts } = await getData();
  const record = records.find((r) => r.id === processId);
  if (!canAdd(record, viewer) || !Array.isArray(items)) redirect(`/p/${encodeURIComponent(String(processId))}`);

  const sentBefore = attempts.get(`sources ${attempt}`);
  if (sentBefore) return JSON.parse(sentBefore);

  const colleagues = colleaguesOn(record, viewer).map((p) => p.id);
  const taken = record.sources.map((s) => s.name);
  const errors: Record<number, SourceProblem> = {};
  const good: SourceRecord[] = [];
  items.slice(0, MAX_FILES + 1).forEach((raw: unknown, i) => {
    const item = readItem(raw);
    const problem: SourceProblem | null =
      i === MAX_FILES
        ? { field: 'file', text: TOO_MANY }
        : item
          ? checkSource(item, taken, colleagues)
          : { field: 'file', text: "This one couldn't be added. Remove it, then add it again." };
    if (problem || !item) {
      errors[i] = problem!;
      return;
    }
    taken.push(item.name);
    good.push({
      id: crypto.randomUUID(),
      name: item.name,
      kind: item.kind,
      size: item.words === undefined ? sizeLabel(item.bytes!) : wordsLabel(item.words),
      addedBy: viewer.id,
      consent: consentFor(item, viewer),
    });
  });

  if (good.length > 0) {
    await changeData((data) => {
      data.records.find((r) => r.id === processId)!.sources.push(...good);
      data.attempts.set(`sources ${attempt}`, JSON.stringify({ errors }));
    });
    revalidatePath('/', 'layout');
  }
  return { errors };
}

const text = (form: FormData, field: string) => {
  const value = form.get(field);
  return typeof value === 'string' ? value : '';
};

/** The source a form is about, if this person can open its process. */
async function sourceIn(form: FormData) {
  const viewer = await getViewer();
  const processId = text(form, 'processId');
  const sourceId = text(form, 'sourceId');
  const find = (records: ProcessRecord[]) => {
    const record = records.find((r) => r.id === processId && roleFor(r, viewer));
    const source = record?.sources.find((s) => s.id === sourceId);
    return record && source && { record, source };
  };
  return { viewer, find, found: find((await getData()).records), back: `/p/${encodeURIComponent(processId)}/sources` };
}

/** Only ever records the signed-in person's own answer. */
export async function answerConsent(form: FormData): Promise<void> {
  const { viewer, find, found, back } = await sourceIn(form);
  const answer = (['given', 'refused'] as const).find((a) => a === text(form, 'answer'));
  if (answer && found && answerOf(found.source, viewer)) {
    await changeData((data) => {
      // Looked up again, because it may have been removed in the meantime.
      const source = find(data.records)?.source;
      const mine = source && answerOf(source, viewer);
      if (mine) mine.answer = answer;
    });
    revalidatePath('/', 'layout');
  }
  redirect(back);
}

/** For someone outside the company, who has no login to answer with. */
export async function recordPermission(_previous: PermissionState, form: FormData): Promise<PermissionState> {
  const { viewer, find, found, back } = await sourceIn(form);
  const needsNote = (source?: SourceRecord) => source?.consent.type === 'outside' && !source.consent.note;
  if (!found || !canAdd(found.record, viewer) || !needsNote(found.source)) redirect(back);

  const note = cleanName(text(form, 'note'));
  if (!hasVisibleText(note)) {
    return { values: { note }, errors: { note: 'Say how they agreed, such as "By email on 2 December".' } };
  }
  if (note.length > MAX_NOTE) return { values: { note }, errors: { note: `Use ${MAX_NOTE} characters or fewer.` } };

  await changeData((data) => {
    const source = find(data.records)?.source;
    if (source && needsNote(source)) source.consent = { type: 'outside', note, recordedBy: viewer.id };
  });
  revalidatePath('/', 'layout');
  redirect(back);
}

export async function removeSource(form: FormData): Promise<void> {
  const { viewer, find, found, back } = await sourceIn(form);
  if (found && canRemoveSource(found.record, found.source, viewer)) {
    await changeData((data) => {
      const now = find(data.records);
      if (now) now.record.sources = now.record.sources.filter((s) => s !== now.source);
    });
    revalidatePath('/', 'layout');
  }
  redirect(back);
}
