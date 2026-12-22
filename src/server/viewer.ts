import 'server-only';
import { cookies } from 'next/headers';
import { roleFor } from './access';
import { PEOPLE, PROCESSES, type Person } from './sample-data';

export const PERSON_COOKIE = 'demo_person';

const SWITCHABLE = [
  'mei-lin',
  'raj-kumar',
  'siti-rahman',
  'arjun-rao',
  'daniel-ong',
  'farah-aziz',
  'ben-carter',
  'priya-nair',
];

/** The role switcher is for development. A production build needs DEMO_ROLES=1 to turn it on. */
export function demoRolesEnabled(): boolean {
  return process.env.NODE_ENV !== 'production' || process.env.DEMO_ROLES === '1';
}

/** The people in the switcher, labelled by their role on Onboarding. */
export function demoPeople(): { person: Person; role: string }[] {
  const onboarding = PROCESSES.find((p) => p.id === 'onboarding')!;
  return SWITCHABLE.map((id) => {
    const person = PEOPLE.find((p) => p.id === id)!;
    return { person, role: roleFor(onboarding, person) ?? 'no access' };
  });
}

/** Who is signed in. There is no real sign-in yet, so this is Mei unless the switcher says otherwise. */
export async function getViewer(): Promise<Person> {
  const people = demoPeople().map((p) => p.person);
  // Read the cookie first so every page is rendered per request, never shared between people.
  const id = (await cookies()).get(PERSON_COOKIE)?.value;
  return (demoRolesEnabled() && people.find((p) => p.id === id)) || people[0];
}
