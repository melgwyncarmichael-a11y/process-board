'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { nameKey } from '@/lib/new-process';
import { type AnswerState, COMPANY_ANSWERS, MAX_ANSWER, type PassOnState, type Saved } from '@/lib/questions';
import { savedLabel } from '@/lib/when';
import { logChange } from './log-change';
import { hasVisibleText } from './new-process';
import { isGone, isLatest, isPaused } from './question-status';
import { canAnswer, canAsk, canChange, nameOf, questionsFor } from './questions';
import { ASK_BY, type ProcessRecord, type QuestionRecord, SAMPLE_NOW_TEXT } from './sample-data';
import { text } from './source-form';
import { type Data, changeData, getData } from './store';
import { getViewer } from './viewer';

// These can be called directly, so each one checks who is asking and trusts nothing in the form.

/** Longer than an answer may be, so nobody loses words they still have to shorten. */
const MAX_UNSENT = 10_000;
const SET_ASIDE =
  "The draft has changed and no longer has this step, so the question is set aside. Copy your words if you'll need them.";
const REMOVED =
  "A source behind this question was removed, so the AI isn't asking it any more. Copy your words if you'll need them.";
const PASSED_ON = 'This question has been passed to someone else.';

const alreadyBy = (name: string) => `${name} has already answered this.`;

/** The question a form is about, on the latest draft, if this person may answer it. */
async function questionIn(form: FormData) {
  const viewer = await getViewer();
  const processId = text(form, 'processId');
  const questionId = text(form, 'questionId');
  const find = (data: Data): { record: ProcessRecord; q: QuestionRecord } | undefined => {
    const record = data.records.find((r) => r.id === processId);
    const q = record?.questions?.find((x) => x.id === questionId);
    return record && q && isLatest(record, q) && canAnswer(record, q, viewer) ? { record, q } : undefined;
  };
  const list = text(form, 'list') === '1' ? '?view=list' : '';
  const back = `/p/${encodeURIComponent(processId)}/draft${list}`;
  const now = await getData();
  /** Still open on their page, but not theirs to answer any more. */
  const passedOn = () => {
    const record = now.records.find((r) => r.id === processId);
    const seen = record && questionsFor(record, viewer)?.open.find((q) => q.id === questionId);
    return Boolean(seen && seen.kind !== 'company' && !seen.canAnswer);
  };
  /** Theirs to answer, until the owner went back to a draft without its step. */
  const setAside = () => {
    const record = now.records.find((r) => r.id === processId);
    const q = record?.questions?.find((x) => x.id === questionId);
    return Boolean(record && q && !q.answer && !isLatest(record, q) && canAnswer(record, q, viewer));
  };
  /** Who answered it, for people working on the process. A draft may have used the answer since their page opened. */
  const answeredBy = () => {
    const record = now.records.find((r) => r.id === processId);
    return record && questionsFor(record, viewer)?.answered.find((q) => q.id === questionId)?.by;
  };
  return { viewer, find, found: find(now), passedOn, setAside, answeredBy, back };
}

/** Line breaks stay. Other control characters, and marks that make text read backwards, go. */
const cleanAnswer = (words: string) =>
  words
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(/[^\P{Cc}\n\t]|[\u202A-\u202E\u2066-\u2069]/gu, '')
    .trim();

function keepUnsent(q: QuestionRecord, personId: string, words: string) {
  const { [personId]: _, ...others } = q.unsent ?? {};
  const unsent = words.trim()
    ? { ...others, [personId]: { text: words.slice(0, MAX_UNSENT), at: new Date().toISOString() } }
    : others;
  if (Object.keys(unsent).length > 0) q.unsent = unsent;
  else delete q.unsent;
}

/** Saves while someone types. Does nothing once the question is answered, or is someone else's. */
export async function saveUnsent(form: FormData): Promise<Saved> {
  const { viewer, find, found } = await questionIn(form);
  if (!found || found.q.answer || found.q.kind === 'company' || isGone(found.record, found.q)) return {};
  return changeData((data) => {
    const now = find(data);
    if (!now || now.q.answer) return {};
    keepUnsent(now.q, viewer.id, text(form, 'text'));
    const at = now.q.unsent?.[viewer.id]?.at;
    return at ? { saved: savedLabel(at, new Date()) } : {};
  });
}

export async function sendAnswer(_previous: AnswerState, form: FormData): Promise<AnswerState> {
  const { viewer, find, found, passedOn, setAside, answeredBy, back } = await questionIn(form);
  const typed = text(form, 'text');
  const problem = (words: string): AnswerState => ({ values: { text: typed }, errors: { text: words } });
  if (passedOn()) return problem(PASSED_ON);
  if (setAside()) return problem(SET_ASIDE);
  const by = answeredBy();
  if (!found && by) return problem(alreadyBy(by));
  if (!found || found.q.kind === 'company') redirect(back);
  // The button people without JavaScript use.
  if (text(form, 'then') === 'save') {
    await saveUnsent(form);
    revalidatePath('/', 'layout');
    redirect(`${back}#q-${found.q.id}`);
  }

  const answer = cleanAnswer(typed);
  if (!hasVisibleText(answer)) return problem('Write your answer first.');
  if (answer.length > MAX_ANSWER) {
    const n = (count: number) => count.toLocaleString('en-GB');
    return problem(`Use ${n(MAX_ANSWER)} characters or fewer. This has ${n(answer.length)}.`);
  }

  const wrong = await changeData((data) => {
    const now = find(data);
    if (!now) return PASSED_ON;
    const { record, q } = now;
    if (q.answer) return alreadyBy(nameOf(q.answer.by));
    if (isGone(record, q)) return REMOVED;
    if (isPaused(record, q)) {
      keepUnsent(q, viewer.id, typed);
      return "This question is paused, because a source it rests on can't be used now. Your words are saved.";
    }
    q.answer = { by: viewer.id, at: SAMPLE_NOW_TEXT, text: answer };
    delete q.unsent;
    logChange(data, record, viewer, `answered a question in ${record.name}`);
  });
  if (wrong) return problem(wrong);
  revalidatePath('/', 'layout');
  redirect(`${back}#questions`);
}

export async function passOn(_previous: PassOnState, form: FormData): Promise<PassOnState> {
  const { viewer, find, found, back } = await questionIn(form);
  if (!found || found.q.answer || found.q.kind === 'company') redirect(back);
  const personId = text(form, 'personId');
  const passed = await changeData((data) => {
    const now = find(data);
    if (!now || now.q.answer || !canAsk(now.record, now.q, viewer).some((p) => p.id === personId)) return false;
    now.q.forId = personId;
    now.q.due = ASK_BY;
    delete now.q.unsent;
    logChange(data, now.record, viewer, `asked someone else to answer a question in ${now.record.name}`);
    return true;
  });
  if (!passed) return { values: { personId }, errors: { personId: 'Choose someone from the list.' } };
  revalidatePath('/', 'layout');
  redirect(`${back}#questions`);
}

/** Yes adds the company to the list on Sources, unless it is there already. */
export async function answerCompany(form: FormData): Promise<void> {
  const { viewer, find, found, back } = await questionIn(form);
  const answer = (['yes', 'no'] as const).find((a) => a === text(form, 'answer'));
  if (!found || found.q.kind !== 'company' || !answer) redirect(back);
  await changeData((data) => {
    const now = find(data);
    if (!now || now.q.answer || isPaused(now.record, now.q)) return;
    const { record, q } = now;
    q.answer = { by: viewer.id, at: SAMPLE_NOW_TEXT, text: COMPANY_ANSWERS[answer] };
    const { companies = [] } = record;
    const listed = companies.some((c) => nameKey(c.name) === nameKey(q.company!.name));
    if (answer === 'yes' && !listed) {
      q.answer.companyId = crypto.randomUUID();
      const { name, does } = q.company!;
      record.companies = [...companies, { id: q.answer.companyId, name, does }];
    }
    logChange(data, record, viewer, `answered a question in ${record.name}`);
  });
  revalidatePath('/', 'layout');
  redirect(`${back}#questions`);
}

/** Opens the question again, with the answer as unsent words. Only for the person who answered. */
export async function changeAnswer(form: FormData): Promise<void> {
  const { viewer, find, found, back } = await questionIn(form);
  // Not `found.q.answer`: a second press finds the question open already, which is what was asked for.
  if (!found) redirect(back);
  await changeData((data) => {
    const now = find(data);
    if (!now || !canChange(now.record, now.q, viewer)) return;
    const { record, q } = now;
    const { companyId, text: words } = q.answer!;
    delete q.answer;
    q.forId = viewer.id;
    if (companyId) record.companies = record.companies?.filter((c) => c.id !== companyId);
    if (q.kind !== 'company') keepUnsent(q, viewer.id, words);
  });
  revalidatePath('/', 'layout');
  redirect(`${back}#q-${found.q.id}`);
}
