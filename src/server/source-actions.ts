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
import { logChange } from './log-change';
import { cleanName, hasVisibleText } from './new-process';
import { ASK_BY, type Person, type ProcessRecord, type SourceRecord } from './sample-data';
import { sourceIn, text } from './source-form';
import { needsPermission } from './source-status';
import { answerOf, canRemoveSource, colleaguesOn, visibleKey } from './sources';
import { changeData, getData } from './store';
import { getViewer } from './viewer';

// These can be called directly, so each one checks who is asking and trusts nothing it is sent.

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

/** The ones that can be added now, and what is wrong with the rest, by their place in the list. */
function sortOut(items: unknown[], record: ProcessRecord, viewer: Person) {
  const colleagues = colleaguesOn(record, viewer).map((p) => p.id);
  const taken = record.sources.map((s) => s.name);
  const errors: Record<number, SourceProblem> = {};
  const good: SourceRecord[] = [];
  items.slice(0, MAX_FILES + 1).forEach((raw, i) => {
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
  return { good, errors };
}

/** Adds what it can, and says what is wrong with the rest, by its place in the list. */
export async function addSources(processId: string, items: NewSource[], attempt: string): Promise<AddResult> {
  const viewer = await getViewer();
  const { records, attempts } = await getData();
  const before = records.find((r) => r.id === processId);
  if (!canAdd(before, viewer) || !Array.isArray(items)) redirect(`/p/${encodeURIComponent(String(processId))}`);

  // With the list itself: one that was changed after its answer got lost is not the same thing sent twice.
  const key = `sources ${attempt} ${JSON.stringify(items)}`;
  const { good, errors } = sortOut(items, before, viewer);
  if (!attempts.has(key) && good.length === 0) {
    // Their page may not show yet what the first try added.
    revalidatePath('/', 'layout');
    return { errors };
  }

  const result = await changeData((data): AddResult => {
    // Looked up and checked again, because the same list may have arrived twice.
    const sentBefore = data.attempts.get(key);
    if (sentBefore) return JSON.parse(sentBefore);
    const record = data.records.find((r) => r.id === processId)!;
    const now = sortOut(items, record, viewer);
    if (now.good.length > 0) {
      record.sources.push(...now.good);
      data.attempts.set(key, JSON.stringify({ errors: now.errors }));
      const n = now.good.length;
      logChange(data, record, viewer, `added ${n} ${n === 1 ? 'source' : 'sources'} to ${record.name}`);
    }
    return { errors: now.errors };
  });
  revalidatePath('/', 'layout');
  return result;
}

/** Only ever records the signed-in person's own answer. */
export async function answerConsent(form: FormData): Promise<void> {
  const { viewer, find, found, back } = await sourceIn(form);
  const answer = (['given', 'refused'] as const).find((a) => a === text(form, 'answer'));
  let changed = false;
  if (answer && found && answerOf(found.source, viewer)) {
    const shown = text(form, 'visible');
    await changeData((data) => {
      // Looked up again, because it may have been removed in the meantime.
      const source = find(data.records)?.source;
      const mine = source && answerOf(source, viewer);
      if (!mine) return;
      // A yes is only for what was on their page. A no needs no such check.
      changed = answer === 'given' && shown !== visibleKey(source);
      if (changed) return;
      mine.answer = answer;
      mine.covers = answer === 'given' ? source.visible?.map((v) => v.what) : undefined;
    });
    revalidatePath('/', 'layout');
  }
  redirect(changed ? `${back}?changed=1` : back);
}

/** For someone outside the company, who has no login to answer with. */
export async function recordPermission(_previous: PermissionState, form: FormData): Promise<PermissionState> {
  const { viewer, find, found, back } = await sourceIn(form);
  const needsNote = (source: SourceRecord) =>
    source.consent.type === 'outside' && needsPermission(source.consent, source.visible);
  if (!found || !canAdd(found.record, viewer) || !needsNote(found.source)) redirect(back);

  const note = cleanName(text(form, 'note'));
  const shown = text(form, 'visible');
  const stale: PermissionState = {
    values: { note },
    errors: { note: 'What the AI can see has changed. Ask them again, then write down how they agreed.' },
  };
  if (shown !== visibleKey(found.source)) {
    revalidatePath('/', 'layout');
    return stale;
  }
  if (!hasVisibleText(note)) {
    return { values: { note }, errors: { note: 'Say how they agreed, such as "By email on 2 December".' } };
  }
  if (note.length > MAX_NOTE) return { values: { note }, errors: { note: `Use ${MAX_NOTE} characters or fewer.` } };

  await changeData((data) => {
    const source = find(data.records)?.source;
    if (source && needsNote(source) && shown === visibleKey(source)) {
      source.consent = { type: 'outside', note, recordedBy: viewer.id, covers: source.visible?.map((v) => v.what) };
    }
  });
  revalidatePath('/', 'layout');
  redirect(back);
}

export async function removeSource(form: FormData): Promise<void> {
  const { viewer, find, found, back } = await sourceIn(form);
  if (found && canRemoveSource(found.record, found.source, viewer)) {
    await changeData((data) => {
      const now = find(data.records);
      if (!now) return;
      now.record.sources = now.record.sources.filter((s) => s !== now.source);
      // Without its name, the same as on the map.
      logChange(data, now.record, viewer, `removed a source from ${now.record.name}`);
    });
    revalidatePath('/', 'layout');
  }
  redirect(back);
}
