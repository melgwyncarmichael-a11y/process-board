import type { AccessLevel } from './types';

export const MAX_NAME = 80;

/** What the form holds. Empty text means not chosen. */
export type NewProcess = {
  name: string;
  area: string;
  level: AccessLevel | '';
  teams: string[];
  approverId: string;
};

export type FormState = { values: NewProcess; errors: Partial<Record<keyof NewProcess, string>> };

/** What the form offers. */
export type NewProcessOptions = {
  owner: string;
  areas: string[];
  teams: string[];
  ownTeams: string[];
  approvers: { id: string; label: string }[];
};
