'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { demoRolesEnabled } from './demo-roles';
import { PERSON_COOKIE, demoPeople } from './viewer';

export async function switchPerson(form: FormData): Promise<void> {
  const id = form.get('person');
  // This can be called directly, so check again here rather than trust the hidden form.
  if (!demoRolesEnabled() || !demoPeople().some(({ person }) => person.id === id)) return;
  (await cookies()).set(PERSON_COOKIE, String(id), { httpOnly: true, sameSite: 'lax', path: '/' });
  // Drop pages the browser holds for the previous person. Setting a cookie already does this; be explicit.
  revalidatePath('/', 'layout');
}
