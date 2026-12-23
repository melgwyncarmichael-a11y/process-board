'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { logChange } from './log-change';
import { isUsedBy } from './question-status';
import { comesAlong, goBackFor, previousOf } from './previous-draft';
import { SAMPLE_NOW_TEXT } from './sample-data';
import { text } from './source-form';
import { changeData, getData } from './store';
import { getViewer } from './viewer';

/** Makes a new draft that copies the previous one, so nothing is lost and going back again undoes it. */
export async function goBack(form: FormData): Promise<void> {
  const viewer = await getViewer();
  const processId = text(form, 'processId');
  const page = `/p/${encodeURIComponent(processId)}/draft`;
  // The draft on their page. A second press finds a newer one, and does nothing.
  const from = Number(text(form, 'from'));
  const find = (records: Awaited<ReturnType<typeof getData>>['records']) => {
    const record = records.find((r) => r.id === processId);
    return record?.draft?.number === from && goBackFor(record, viewer)?.state === 'yes' ? record : undefined;
  };
  if (!find((await getData()).records)) redirect(page);
  await changeData((data) => {
    const record = find(data.records);
    if (!record) return;
    const to = previousOf(record)!;
    const number = from + 1;
    // An answer that draft was made with is part of the copy, so it isn't new.
    for (const q of record.questions ?? []) if (comesAlong(from, to, q) && !isUsedBy(to, q)) q.draft = number;
    record.earlierDrafts = [...record.earlierDrafts!, record.draft!];
    record.draft = {
      ...structuredClone(to),
      number,
      copyOf: { number: to.number, by: viewer.id, at: SAMPLE_NOW_TEXT },
    };
    // One that failed was made from the draft being left.
    delete record.drafting;
    logChange(data, record, viewer, `went back to draft ${to.number} of ${record.name}`);
  });
  revalidatePath('/', 'layout');
  redirect(page);
}
