'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { MAX_REASON, PRIVATE, type Private, type ReasonState, isPrivate } from '@/lib/privacy';
import { cleanName, hasVisibleText } from './new-process';
import { ASK_BY, type ActivityRecord, type Person, type ProcessRecord, SAMPLE_NOW_TEXT, type SourceRecord } from './sample-data';
import { sourceIn, text } from './source-form';
import { canRemoveSource } from './sources';
import { changeData } from './store';

// These can be called directly, so each one checks who is asking and trusts nothing in the form.

const isVisible = (source: SourceRecord, what: Private) => Boolean(source.visible?.some((v) => v.what === what));

const logged = (viewer: Person, record: ProcessRecord, words: string, comment?: string): ActivityRecord => ({
  id: crypto.randomUUID(),
  processId: record.id,
  actor: viewer.name,
  text: words,
  comment,
  evidenceOnly: true,
  at: SAMPLE_NOW_TEXT,
});

/** Lets the AI see one kind of personal data in one source. Everyone else who agreed is asked again. */
export async function showToAi(_previous: ReasonState, form: FormData): Promise<ReasonState> {
  const { viewer, find, found, back } = await sourceIn(form);
  const what = text(form, 'what');
  if (!found || !isPrivate(what) || !canRemoveSource(found.record, found.source, viewer) || isVisible(found.source, what)) {
    redirect(back);
  }

  const reason = cleanName(text(form, 'reason'));
  if (!hasVisibleText(reason)) {
    return { values: { reason }, errors: { reason: 'Say why, such as "The amounts decide which approval is needed".' } };
  }
  if (reason.length > MAX_REASON) {
    return { values: { reason }, errors: { reason: `Use ${MAX_REASON} characters or fewer.` } };
  }

  await changeData((data) => {
    const now = find(data.records);
    if (!now || isVisible(now.source, what)) return;
    const { record, source } = now;
    source.visible = [...(source.visible ?? []), { id: crypto.randomUUID(), what, by: viewer.id, reason }];
    if (source.consent.type === 'people') {
      for (const p of source.consent.people) {
        if (p.answer !== 'given') continue;
        // They chose this, so their own yes covers it.
        if (p.personId === viewer.id) p.covers = [...(p.covers ?? []), what];
        else p.due = ASK_BY;
      }
    }
    data.activity.unshift(logged(viewer, record, `let the AI see ${PRIVATE[what]} in “${source.name}”`, reason));
  });
  revalidatePath('/', 'layout');
  redirect(`${back}?preview=${found.source.id}`);
}

/** Hiding needs no reason, and asks no one. */
export async function hideFromAi(form: FormData): Promise<void> {
  const { viewer, find, found, back } = await sourceIn(form);
  const what = text(form, 'what');
  if (!found || !isPrivate(what) || !canRemoveSource(found.record, found.source, viewer) || !isVisible(found.source, what)) {
    redirect(back);
  }
  await changeData((data) => {
    const now = find(data.records);
    if (!now || !isVisible(now.source, what)) return;
    const { record, source } = now;
    source.visible = source.visible!.filter((v) => v.what !== what);
    // If it is ever shown again, for another reason, people are asked again.
    const forget = (covers?: Private[]) => covers?.filter((c) => c !== what);
    if (source.consent.type === 'people') for (const p of source.consent.people) p.covers = forget(p.covers);
    if (source.consent.type === 'outside') source.consent.covers = forget(source.consent.covers);
    data.activity.unshift(logged(viewer, record, `hid ${PRIVATE[what]} from the AI again in “${source.name}”`));
  });
  revalidatePath('/', 'layout');
  redirect(`${back}?preview=${found.source.id}`);
}
