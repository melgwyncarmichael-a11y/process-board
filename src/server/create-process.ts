'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { FormState } from '@/lib/new-process';
import { checkNewProcess, readForm, recordFor } from './new-process';
import { addRecord, findAttempt, getRecords } from './store';
import { getViewer } from './viewer';

/** Can be called directly, so it trusts nothing in the form. The owner is whoever is signed in. */
export async function createProcess(_previous: FormState, form: FormData): Promise<FormState> {
  const attempt = String(form.get('attempt'));
  let id = await findAttempt(attempt);
  if (!id) {
    const owner = await getViewer();
    const records = await getRecords();
    const values = readForm(form);
    const errors = checkNewProcess(values, owner, records);
    if (Object.keys(errors).length > 0) return { values, errors };
    const record = recordFor(values, owner, records);
    await addRecord(record, attempt);
    id = record.id;
    revalidatePath('/', 'layout');
  }
  redirect(`/p/${id}/sources`);
}
