import 'server-only';
import { type FormState, MAX_NAME, type NewProcess, type NewProcessOptions } from '@/lib/new-process';
import type { AccessLevel } from '@/lib/types';
import { AREAS, PEOPLE, type Person, type ProcessRecord, SAMPLE_NOW_TEXT } from './sample-data';

const LEVELS: AccessLevel[] = ['open', 'team', 'restricted'];
const TEAMS = [...new Set(PEOPLE.flatMap((p) => p.teams))].sort();

export function optionsFor(person: Person): NewProcessOptions {
  return {
    owner: person.name,
    areas: AREAS.map((a) => a.name),
    teams: TEAMS,
    ownTeams: person.teams,
    approvers: PEOPLE.filter((p) => p.id !== person.id).map((p) => ({ id: p.id, label: `${p.name}, ${p.job}` })),
  };
}

/** One line, without control characters or marks that make text read backwards. */
export const cleanName = (name: string) =>
  name
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .replace(/[\p{Cc}\u202A-\u202E\u2066-\u2069]/gu, '')
    .trim();

/** Reads only the fields the form has. Anything else posted is ignored. */
export function readForm(form: FormData): NewProcess {
  const text = (field: string) => {
    const value = form.get(field);
    return typeof value === 'string' ? value : '';
  };
  return {
    name: cleanName(text('name')),
    area: text('area'),
    level: LEVELS.find((l) => l === text('level')) ?? '',
    teams: [...new Set(form.getAll('teams').filter((t) => typeof t === 'string'))],
    approverId: text('approverId'),
  };
}

export function checkNewProcess(values: NewProcess, owner: Person, records: ProcessRecord[]): FormState['errors'] {
  const { name, area, level, teams, approverId } = values;
  const errors: FormState['errors'] = {};
  const key = (n: string) => cleanName(n).toLowerCase();
  // Names are visible to everyone, so saying one is taken gives nothing away.
  const taken = records.find((p) => key(p.name) === key(name));

  if (!/[\p{L}\p{N}\p{P}\p{S}]/u.test(name)) errors.name = 'Enter a name, such as "Leaver checklist".';
  else if (name.length > MAX_NAME) errors.name = `Use ${MAX_NAME} characters or fewer.`;
  else if (taken) errors.name = `There is already a process called ${taken.name}. Choose another name.`;

  if (!AREAS.some((a) => a.name === area)) errors.area = 'Choose a process area.';

  if (!level) errors.level = 'Choose who can see it.';
  else if (level === 'team' && teams.length === 0) errors.teams = 'Choose at least one team.';
  else if (level === 'team' && !teams.every((t) => TEAMS.includes(t))) errors.teams = 'Choose teams from the list.';

  if (approverId === owner.id) errors.approverId = "You can't approve your own process. Choose someone else.";
  else if (approverId && !PEOPLE.some((p) => p.id === approverId)) {
    errors.approverId = 'Choose an approver from the list.';
  }
  return errors;
}

/** The name in letters, digits and hyphens, with a number added if that is taken. */
export function idFor(name: string, records: ProcessRecord[]): string {
  const base =
    name
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'process';
  let id = base;
  for (let n = 2; records.some((p) => p.id === id); n++) id = `${base}-${n}`;
  return id;
}

/** Only for values that passed `checkNewProcess`. */
export function recordFor(values: NewProcess, owner: Person, records: ProcessRecord[]): ProcessRecord {
  const { name, area, level, teams, approverId } = values;
  if (!level) throw new Error('Check the form first');
  return {
    id: idFor(name, records),
    name,
    updatedAt: SAMPLE_NOW_TEXT,
    area,
    level,
    teams: level === 'team' ? teams : [],
    viewersSeeEvidence: false,
    members: [
      { personId: owner.id, role: 'owner' },
      ...(approverId ? [{ personId: approverId, role: 'approver' as const }] : []),
    ],
    sources: { read: 0, onHold: 0 },
  };
}
