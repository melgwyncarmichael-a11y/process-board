'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  PROCESS_FIELDS,
  PROCESS_PART,
  STEP_FIELDS,
  type SaveState,
  type StepInput,
  allBlank,
  fieldName,
  readProcess,
  readStep,
  stepPart,
} from '@/lib/savings';
import { capabilitiesFor, roleFor } from './access';
import { logNumbers } from './log-change';
import { nameOf } from './questions';
import { type Person, type ProcessRecord, SAMPLE_NOW_TEXT } from './sample-data';
import { text } from './source-form';
import { changeData, getData } from './store';
import { getViewer } from './viewer';

// This can be called directly, so it checks who is asking and trusts nothing in the form.

const canSave = (record: ProcessRecord | undefined, viewer: Person): record is ProcessRecord =>
  Boolean(record && roleFor(record, viewer) && capabilitiesFor(record, viewer).canSaveNumbers);

/** Every step it has ever had, so numbers sent just as a new draft arrives aren't lost. */
const stepNames = ({ draft, earlierDrafts = [] }: ProcessRecord) =>
  new Map([...earlierDrafts, ...(draft ? [draft] : [])].flatMap((d) => d.steps.map((s) => [s.id, s.name] as const)));

const sameStep = (a: StepInput | null, b: StepInput | undefined) => {
  if (!a || !b) return !a && !b;
  const all = ({ today, whatIf, times, how }: StepInput) =>
    JSON.stringify([STEP_FIELDS.map((f) => [today[f], whatIf?.[f] ?? null]), times ?? null, how]);
  return all(a) === all(b);
};

/** Saves every part of the form, or none of it. */
export async function saveSavings(_previous: SaveState, form: FormData): Promise<SaveState> {
  const viewer = await getViewer();
  const processId = text(form, 'processId');
  const find = (records: ProcessRecord[]) => records.find((r) => r.id === processId);
  const away = `/p/${encodeURIComponent(processId)}/savings`;
  if (!canSave(find((await getData()).records), viewer)) redirect(away);

  const state = await changeData((data): SaveState | null => {
    const record = find(data.records);
    if (!canSave(record, viewer)) return null;
    const saved = record.savings ?? { steps: {} };
    const errors: SaveState['errors'] = {};
    const problems: string[] = [];
    const revs: SaveState['revs'] = {};
    const changes: (() => void)[] = [];
    const stamp = () => ({ by: viewer.id, at: SAMPLE_NOW_TEXT, rev: crypto.randomUUID() });
    const wasSent = (part: string) => form.has(fieldName(part, 'rev'));
    const typedIn = (part: string) => (field: string) => text(form, fieldName(part, field));
    const note = (part: string, wrong: Record<string, string>) => {
      for (const [field, message] of Object.entries(wrong)) errors[fieldName(part, field)] = message;
      return Object.keys(wrong).length > 0;
    };

    /** Whether someone else's numbers would be replaced without this person having seen them. */
    const clashes = (part: string, about: string, now: { rev: string; by: string } | undefined) => {
      if (text(form, fieldName(part, 'rev')) === (now?.rev ?? '')) return false;
      revs[part] = now?.rev ?? '';
      const who = now ? `${nameOf(now.by)} changed` : 'Someone removed';
      problems.push(
        `${who} the numbers for ${about} while you were working. Nothing of yours is saved yet. Undo your changes to see theirs, or save again to replace them.`,
      );
      return true;
    };

    if (wasSent(PROCESS_PART)) {
      const now = saved.process;
      const typed = typedIn(PROCESS_PART);
      const { numbers: sent, errors: wrong } = readProcess(typed);
      // Never put in, and still empty: there is nothing to save.
      const isUntouched = !now && allBlank(PROCESS_FIELDS, typed);
      if (sent) {
        const isSame = PROCESS_FIELDS.every((f) => sent[f] === now?.[f]);
        if (!isSame && !clashes(PROCESS_PART, 'the whole process', now)) {
          changes.push(() => (saved.process = { ...sent, ...stamp() }));
        }
      } else if (!isUntouched) note(PROCESS_PART, wrong);
    }
    for (const [id, name] of stepNames(record)) {
      const part = stepPart(id);
      if (!wasSent(part)) continue;
      const now = saved.steps[id];
      const { numbers: sent, errors: wrong } = readStep(typedIn(part));
      if (note(part, wrong)) continue;
      if (sameStep(sent, now) || clashes(part, `“${name}”`, now)) continue;
      changes.push(() => {
        if (sent) saved.steps[id] = { ...sent, ...stamp() };
        else delete saved.steps[id];
      });
    }

    if (problems.length > 0 || Object.keys(errors).length > 0) {
      const values = Object.fromEntries([...form].flatMap(([k, v]) => (typeof v === 'string' ? [[k, v]] : [])));
      return { errors, problems, revs, values };
    }
    if (changes.length > 0) {
      for (const change of changes) change();
      record.savings = saved;
      logNumbers(data, record, viewer);
    }
    return { errors, problems, revs, values: {}, saved: crypto.randomUUID() };
  });
  if (!state) redirect(away);
  revalidatePath('/', 'layout');
  return state;
}
