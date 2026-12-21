'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { FormState } from '@/lib/new-process';
import { checkNewProcess, readForm, recordFor } from './new-process';
import { changeData, getData } from './store';
import { getViewer } from './viewer';

/** Can be called directly, so it trusts nothing in the form. The owner is whoever is signed in. */
export async function createProcess(_previous: FormState, form: FormData): Promise<FormState> {
  const attempt = String(form.get('attempt'));
  const { records, attempts } = await getData();
  let id = attempts.get(attempt);
  if (!id) {
    const owner = await getViewer();
    const values = readForm(form);
    const errors = checkNewProcess(values, owner, records);
    if (Object.keys(errors).length > 0) return { values, errors };
    const record = recordFor(values, owner, records);
    await changeData((data) => {
      data.records.push(record);
      data.attempts.set(attempt, record.id);
    });
    id = record.id;
    revalidatePath('/', 'layout');
  }
  redirect(`/p/${id}/sources`);
}
