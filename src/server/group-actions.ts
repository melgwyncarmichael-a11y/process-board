'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { GroupState } from '@/lib/groups';
import { MAX_NAME, nameKey } from '@/lib/new-process';
import { roleFor } from './access';
import { groupsFor } from './groups';
import { cleanName, hasVisibleText } from './new-process';
import { AREAS } from './sample-data';
import { type Data, changeData, getData } from './store';
import { getViewer } from './viewer';

// These can be called directly, so each one checks who is asking and trusts nothing in the form.

const text = (form: FormData, field: string) => {
  const value = form.get(field);
  return typeof value === 'string' ? value : '';
};

/** `others`: groups this person can see. A clash with one they can't see is allowed, because saying so would reveal it. */
function nameProblem(name: string, others: { name: string }[]): string | undefined {
  if (!hasVisibleText(name)) return 'Enter a name, such as "New starters".';
  if (name.length > MAX_NAME) return `Use ${MAX_NAME} characters or fewer.`;
  const taken = others.find((g) => nameKey(g.name) === nameKey(name));
  return taken && `You already have a group called ${taken.name}. Choose another name.`;
}

export async function createGroup(_previous: GroupState, form: FormData): Promise<GroupState> {
  const viewer = await getViewer();
  const attempt = text(form, 'attempt');
  const values = { name: cleanName(text(form, 'name')), area: text(form, 'area') };
  /** What this form made before, or what is wrong with it. */
  const check = ({ records, groups, attempts }: Data): { id: string } | { errors: GroupState['errors'] } | undefined => {
    const id = attempts.get(attempt);
    if (id) return { id };
    const name = nameProblem(values.name, groupsFor(viewer, groups, records));
    const area = AREAS.some((a) => a.name === values.area) ? undefined : 'Choose a process area.';
    return name || area ? { errors: { ...(name && { name }), ...(area && { area }) } } : undefined;
  };

  const result =
    check(await getData()) ??
    (await changeData((data) => {
      // Again, because the same form may have arrived twice.
      const now = check(data);
      if (now) return now;
      const id = crypto.randomUUID();
      data.groups.push({ id, ...values, creatorId: viewer.id });
      data.attempts.set(attempt, id);
      return { id };
    }));
  if ('errors' in result) return { values, errors: result.errors };
  revalidatePath('/', 'layout');
  redirect(`/groups/${result.id}`);
}

export async function renameGroup(_previous: GroupState, form: FormData): Promise<GroupState> {
  const viewer = await getViewer();
  const id = text(form, 'groupId');
  const name = cleanName(text(form, 'name'));
  /** The group, and what is wrong with its new name. Nothing if it isn't theirs, or has gone. */
  const check = ({ records, groups }: Data) => {
    const group = groups.find((g) => g.id === id && g.creatorId === viewer.id);
    const others = groupsFor(viewer, groups, records).filter((g) => g.id !== id);
    return group && { group, problem: nameProblem(name, others) };
  };

  let found = check(await getData());
  if (found && !found.problem) {
    found = await changeData((data) => {
      // Again, because another tab may have renamed or removed a group since.
      const now = check(data);
      if (now && !now.problem) now.group.name = name;
      return now;
    });
  }
  if (!found) redirect('/groups');
  const { group, problem } = found;
  if (problem) return { values: { name, area: group.area }, errors: { name: problem } };
  revalidatePath('/', 'layout');
  redirect(`/groups/${id}`);
}

/** Every process stays, with the same people and access. */
export async function removeGroup(form: FormData): Promise<void> {
  const viewer = await getViewer();
  const id = text(form, 'groupId');
  if ((await getData()).groups.some((g) => g.id === id && g.creatorId === viewer.id)) {
    await changeData((data) => {
      data.groups = data.groups.filter((g) => g.id !== id);
      for (const record of data.records) if (record.groupId === id) delete record.groupId;
    });
    revalidatePath('/', 'layout');
  }
  redirect('/groups');
}

/** Puts ticked processes in the group and takes unticked ones out. Only processes this person owns ever move. */
export async function chooseProcesses(form: FormData): Promise<void> {
  const viewer = await getViewer();
  const id = text(form, 'groupId');
  const find = ({ groups, records }: Data) => groupsFor(viewer, groups, records).find((g) => g.id === id);
  if (!find(await getData())) redirect('/groups');

  // Only what the form showed: a process added since then wasn't unticked, just unseen.
  const shown = form.getAll('shown');
  const ticked = form.getAll('processes');
  await changeData((data) => {
    // Again, because another tab may have removed it since.
    const group = find(data);
    if (!group) return;
    for (const record of data.records) {
      const mine = roleFor(record, viewer) === 'owner' && record.area === group.area;
      if (!mine || !shown.includes(record.id)) continue;
      if (ticked.includes(record.id)) record.groupId = id;
      else if (record.groupId === id) delete record.groupId;
    }
  });
  revalidatePath('/', 'layout');

  redirect(find(await getData()) ? `/groups/${id}` : '/processes');
}
