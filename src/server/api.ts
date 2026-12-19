import 'server-only';
import type { Areas } from '@/lib/areas';
import type { HomeData } from '@/lib/home';
import type { Library } from '@/lib/library';
import type { NewProcessOptions } from '@/lib/new-process';
import type { SearchResults } from '@/lib/search';
import type { ProcessSummary } from '@/lib/types';
import { summaryFor } from './access';
import { areasFor } from './areas';
import { homeFor } from './home';
import { libraryFor } from './library';
import { optionsFor } from './new-process';
import { searchFor } from './search';
import { getRecords } from './store';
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
  /** What the signed-in person can choose when starting a process. */
  getNewProcessOptions(): Promise<NewProcessOptions>;
}

export const api: Api = {
  async getProcess(id) {
    const record = (await getRecords()).find((p) => p.id === id);
    return record ? summaryFor(record, await getViewer()) : null;
  },
  async getHome() {
    return homeFor(await getViewer(), await getRecords());
  },
  async search(query) {
    return searchFor(await getViewer(), query, await getRecords());
  },
  async getLibrary(raw) {
    return libraryFor(await getViewer(), raw, await getRecords());
  },
  async getAreas() {
    return areasFor(await getViewer(), await getRecords());
  },
  async getNewProcessOptions() {
    return optionsFor(await getViewer());
  },
};
