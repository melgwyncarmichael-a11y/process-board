import 'server-only';
import type { Group, GroupListItem } from '@/lib/groups';
import { roleFor } from './access';
import { openCount, rowsFor, stageCounts } from './areas';
import { homeFor } from './home';
import { type GroupRecord, PEOPLE, type Person, type ProcessRecord } from './sample-data';

/** What this person can open in a group, or null if they may not know the group exists. */
function openIn(group: GroupRecord, person: Person, records: ProcessRecord[]): ProcessRecord[] | null {
  const open = records.filter((r) => r.groupId === group.id && roleFor(r, person));
  return open.length > 0 || group.creatorId === person.id ? open : null;
}

/** Groups this person made, or can open something in. A group never gives access to anything. */
export function groupsFor(person: Person, groups: GroupRecord[], records: ProcessRecord[]): GroupListItem[] {
  return groups
    .flatMap((group) => {
      const open = openIn(group, person, records);
      return open ? [{ id: group.id, name: group.name, area: group.area, open: open.length }] : [];
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** null both when there is no such group and when this person may not know about it. */
export function groupFor(
  person: Person,
  id: string,
  groups: GroupRecord[],
  records: ProcessRecord[],
): Group | null {
  const group = groups.find((g) => g.id === id);
  const open = group && openIn(group, person, records);
  if (!group || !open) return null;

  const rows = rowsFor(person, open);
  return {
    id,
    name: group.name,
    area: group.area,
    creator: PEOPLE.find((p) => p.id === group.creatorId)!.name,
    canManage: group.creatorId === person.id,
    summary: [openCount(rows.length), ...stageCounts(rows)].join(' · '),
    rows,
    tasks: homeFor(person, open).tasks,
    choices: records
      .filter((r) => r.area === group.area && roleFor(r, person) === 'owner')
      .map((r) => ({
        id: r.id,
        name: r.name,
        inGroup: r.groupId === id,
        // They own this process, so they can see the group it is in.
        ...(r.groupId && r.groupId !== id && { elsewhere: groups.find((g) => g.id === r.groupId)?.name }),
      }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}
