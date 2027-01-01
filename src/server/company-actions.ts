'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { nameKey } from '@/lib/new-process';
import { type CompanyState, MAX_DOES, MAX_NAME } from '@/lib/sources';
import { capabilitiesFor, roleFor } from './access';
import { cleanName, hasVisibleText } from './new-process';
import type { ProcessRecord } from './sample-data';
import { changeData, getData } from './store';
import { getViewer } from './viewer';

// These can be called directly, so each one checks who is asking and trusts nothing in the form.

const text = (form: FormData, field: string) => {
  const value = form.get(field);
  return typeof value === 'string' ? value : '';
};

/** The process a form is about, or away from here if this person can't add to it. */
async function processIn(form: FormData): Promise<ProcessRecord> {
  const viewer = await getViewer();
  const id = text(form, 'processId');
  const record = (await getData()).records.find((r) => r.id === id);
  if (!record || !roleFor(record, viewer) || !capabilitiesFor(record, viewer).canAddSources) {
    redirect(`/p/${encodeURIComponent(id)}/sources`);
  }
  return record;
}

export async function addCompany(_previous: CompanyState, form: FormData): Promise<CompanyState> {
  const before = await processIn(form);
  const values = { name: cleanName(text(form, 'name')), does: cleanName(text(form, 'does')) };
  const check = ({ companies = [] }: ProcessRecord): CompanyState | undefined => {
    const errors: CompanyState['errors'] = {};
    const taken = companies.find((c) => nameKey(c.name) === nameKey(values.name));
    if (!hasVisibleText(values.name)) errors.name = "Enter the company's name.";
    else if (values.name.length > MAX_NAME) errors.name = `Use ${MAX_NAME} characters or fewer.`;
    else if (taken) errors.name = `${taken.name} is already on the list.`;

    if (!hasVisibleText(values.does)) errors.does = 'Say what they do, such as "Delivers laptops".';
    else if (values.does.length > MAX_DOES) errors.does = `Use ${MAX_DOES} characters or fewer.`;
    return errors.name || errors.does ? { values, errors } : undefined;
  };

  const problem =
    check(before) ??
    (await changeData((data) => {
      const record = data.records.find((r) => r.id === before.id)!;
      // Again, because the same form may have arrived twice.
      const now = check(record);
      if (!now) record.companies = [...(record.companies ?? []), { id: crypto.randomUUID(), ...values }];
      return now;
    }));
  if (problem) return problem;
  revalidatePath('/', 'layout');
  return { values: { name: '', does: '' }, errors: {}, added: values.name };
}

export async function removeCompany(form: FormData): Promise<void> {
  const { id } = await processIn(form);
  const companyId = text(form, 'companyId');
  await changeData((data) => {
    const record = data.records.find((r) => r.id === id)!;
    record.companies = record.companies?.filter((c) => c.id !== companyId);
  });
  revalidatePath('/', 'layout');
  redirect(`/p/${id}/sources`);
}
