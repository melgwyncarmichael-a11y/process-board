import 'server-only';
import type { Areas } from '@/lib/areas';
import type { HomeData } from '@/lib/home';
import type { Library } from '@/lib/library';
import type { SearchResults } from '@/lib/search';
import type { ProcessSummary } from '@/lib/types';
import { summaryFor } from './access';
import { areasFor } from './areas';
import { homeFor } from './home';
import { libraryFor } from './library';
import { PROCESSES } from './sample-data';
import { searchFor } from './search';
import { getViewer } from './viewer';

/** Everything pages may ask for. The real backend replaces the implementation below, not this. */
export interface Api {
  /** A process as the signed-in person may see it, or null if there is no such process. */
  getProcess(id: string): Promise<ProcessSummary | null>;
  /** Tasks, processes and activity for the signed-in person. */
  getHome(): Promise<HomeData>;
  /** Processes, steps and people the signed-in person may see. */
  search(query: string): Promise<SearchResults>;
  /** Every process the signed-in person may know about. Unknown filters are ignored. */
  getLibrary(raw: { show?: string; area?: string; q?: string }): Promise<Library>;
  /** Process areas, with the processes the signed-in person can open. */
  getAreas(): Promise<Areas>;
}

export const api: Api = {
  async getProcess(id) {
    const record = PROCESSES.find((p) => p.id === id);
    return record ? summaryFor(record, await getViewer()) : null;
  },
  async getHome() {
    return homeFor(await getViewer());
  },
  async search(query) {
    return searchFor(await getViewer(), query);
  },
  async getLibrary(raw) {
    return libraryFor(await getViewer(), raw);
  },
  async getAreas() {
    return areasFor(await getViewer());
  },
};
