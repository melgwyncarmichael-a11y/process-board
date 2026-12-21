import 'server-only';
import type { Metadata } from 'next';
import type { Group } from '@/lib/groups';
import { api } from './api';

export const NOT_FOUND_TITLE = 'Page not found';

/** Tab title for a process page. Without access it is only the name, whichever page was asked for. */
export async function processMetadata(processId: string, page?: string, version?: string): Promise<Metadata> {
  const p = await api.getProcess(processId);
  if (!p) return { title: NOT_FOUND_TITLE };
  if (p.access === 'none') return { title: p.name };
  if (version !== undefined && version !== String(p.version?.number)) return { title: NOT_FOUND_TITLE };
  return { title: page ? `${page} · ${p.name}` : p.name };
}

/** Tab title for a group's page. The same as for a made-up address if this person may not see it. */
export async function groupMetadata(
  groupId: string,
  page?: string,
  allowed: (group: Group) => boolean = () => true,
): Promise<Metadata> {
  const group = await api.getGroup(groupId);
  if (!group || !allowed(group)) return { title: NOT_FOUND_TITLE };
  return { title: page ? `${page} · ${group.name}` : group.name };
}
