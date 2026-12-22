import type { Role } from './types';

export const MIN_QUERY = 2;
export const MAX_QUERY = 100;

export type SearchResults = {
  query: string;
  processes: { id: string; name: string; area: string }[];
  steps: { id: string; name: string; team: string; processId: string; processName: string; href: string }[];
  people: {
    id: string;
    name: string;
    job: string;
    on: { processId: string; processName: string; role: Role }[];
  }[];
};
