import 'server-only';
import type { Areas } from '@/lib/areas';
import type { Group, GroupListItem } from '@/lib/groups';
import type { HomeData } from '@/lib/home';
import type { Library } from '@/lib/library';
import type { DraftView } from '@/lib/map';
import type { NewProcessOptions } from '@/lib/new-process';
import type { SavingsView } from '@/lib/savings';
import type { SearchResults } from '@/lib/search';
import type { SourcesView } from '@/lib/sources';
import type { ProcessSummary } from '@/lib/types';
import { summaryFor } from './access';
import { areasFor } from './areas';
import { draftFor } from './draft';
import { groupFor, groupsFor } from './groups';
import { homeFor } from './home';
import { libraryFor } from './library';
import { optionsFor } from './new-process';
import { savingsView } from './savings';
import { searchFor } from './search';
import { sourcesFor } from './sources';
import { getData } from './store';
import { getViewer } from './viewer';

/** Everything pages may ask for. The real backend replaces the implementation below, not this. */
export interface Api {
  /** A process as the signed-in person may see it, or null if there is no such process. */
  getProcess(id: string): Promise<ProcessSummary | null>;
  /** A process's sources, or null if this person can't open it or there is no such process. */
  getSources(processId: string): Promise<SourcesView | null>;
  /** A process's latest draft, or null if this person can't open it or there is no such process. */
  getDraft(processId: string): Promise<DraftView | null>;
  /** The time, cost and errors people put in, or null if this person can't open the process or there is none. */
  getSavings(processId: string): Promise<SavingsView | null>;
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
  /** Groups the signed-in person made or can open something in, from A to Z. */
  getGroups(): Promise<GroupListItem[]>;
  /** One group, or null if it doesn't exist or this person may not know that it does. */
  getGroup(id: string): Promise<Group | null>;
}

export const api: Api = {
  async getProcess(id) {
    const { records, groups } = await getData();
    const record = records.find((p) => p.id === id);
    return record ? summaryFor(record, await getViewer(), groups) : null;
  },
  async getSources(processId) {
    const record = (await getData()).records.find((p) => p.id === processId);
    return record ? sourcesFor(record, await getViewer()) : null;
  },
  async getDraft(processId) {
    const record = (await getData()).records.find((p) => p.id === processId);
    return record ? draftFor(record, await getViewer()) : null;
  },
  async getSavings(processId) {
    const record = (await getData()).records.find((p) => p.id === processId);
    return record ? savingsView(record, await getViewer()) : null;
  },
  async getHome() {
    const { records, activity } = await getData();
    return homeFor(await getViewer(), records, undefined, activity);
  },
  async search(query) {
    return searchFor(await getViewer(), query, (await getData()).records);
  },
  async getLibrary(raw) {
    return libraryFor(await getViewer(), raw, (await getData()).records);
  },
  async getAreas() {
    return areasFor(await getViewer(), (await getData()).records);
  },
  async getNewProcessOptions() {
    const viewer = await getViewer();
    const { records, groups } = await getData();
    return optionsFor(viewer, groupsFor(viewer, groups, records));
  },
  async getGroups() {
    const { records, groups } = await getData();
    return groupsFor(await getViewer(), groups, records);
  },
  async getGroup(id) {
    const { records, groups } = await getData();
    return groupFor(await getViewer(), id, groups, records);
  },
};
