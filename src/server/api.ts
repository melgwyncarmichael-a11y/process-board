import 'server-only';
import type { ProcessSummary } from '@/lib/types';
import { summaryFor } from './access';
import { PROCESSES } from './sample-data';
import { getViewer } from './viewer';

/** Everything pages may ask for. The real backend replaces the implementation below, not this. */
export interface Api {
  /** A process as the signed-in person may see it, or null if there is no such process. */
  getProcess(id: string): Promise<ProcessSummary | null>;
}

export const api: Api = {
  async getProcess(id) {
    const record = PROCESSES.find((p) => p.id === id);
    return record ? summaryFor(record, await getViewer()) : null;
  },
};
