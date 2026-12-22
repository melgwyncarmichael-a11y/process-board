'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { FormState } from '@/lib/new-process';
import { groupsFor } from './groups';
import { checkNewProcess, readForm, recordFor } from './new-process';
import { type Data, changeData, getData } from './store';
import { getViewer } from './viewer';

/** Can be called directly, so it trusts nothing in the form. The owner is whoever is signed in. */
export async function createProcess(_previous: FormState, form: FormData): Promise<FormState> {
  const attempt = String(form.get('attempt'));
  const owner = await getViewer();
  const values = readForm(form);
  /** What this form made before, or what is wrong with it. */
  const check = ({ records, groups, attempts }: Data): { id: string } | { errors: FormState['errors'] } | undefined => {
    const id = attempts.get(attempt);
    if (id) return { id };
    const errors = checkNewProcess(values, owner, records, groupsFor(owner, groups, records));
    return Object.keys(errors).length > 0 ? { errors } : undefined;
  };

  const result =
    check(await getData()) ??
    (await changeData((data) => {
      // Again, because the same form may have arrived twice.
      const now = check(data);
      if (now) return now;
      const record = recordFor(values, owner, data.records);
      data.records.push(record);
      data.attempts.set(attempt, record.id);
      return { id: record.id };
    }));
  if ('errors' in result) return { values, errors: result.errors };
  revalidatePath('/', 'layout');
  redirect(`/p/${result.id}/sources`);
}
