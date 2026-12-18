import type { Metadata } from 'next';
import { getProcessSummary } from './process-summary';

export const NOT_FOUND_TITLE = 'Page not found';

/** Tab title for a process page. Without access it is only the name, whichever page was asked for. */
export async function processMetadata(processId: string, page?: string, version?: string): Promise<Metadata> {
  const p = await getProcessSummary(processId);
  if (!p) return { title: NOT_FOUND_TITLE };
  if (p.access === 'none') return { title: p.name };
  if (version !== undefined && version !== String(p.version?.number)) return { title: NOT_FOUND_TITLE };
  return { title: page ? `${page} · ${p.name}` : p.name };
}
