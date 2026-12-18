import type { GrantedProcess } from '@/lib/types';
import { summaryFor } from './access';
import { PEOPLE, PROCESSES } from './sample-data';

/** Test helper: a sample process as one person sees it. */
export function seenBy(personId: string, processId: string) {
  const person = PEOPLE.find((p) => p.id === personId)!;
  return summaryFor(PROCESSES.find((p) => p.id === processId)!, person);
}

export function grantedTo(personId: string, processId: string): GrantedProcess {
  const p = seenBy(personId, processId);
  if (p.access !== 'granted') throw new Error(`${personId} has no access to ${processId}`);
  return p;
}
