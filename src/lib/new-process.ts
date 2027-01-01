import type { AccessLevel, GroupLink } from './types';

export const MAX_NAME = 80;

/** Two names with the same key look the same to people: capitals, spaces and invisible characters don't count. */
export const nameKey = (name: string) =>
  name
    .normalize('NFC')
    .replace(/\p{Default_Ignorable_Code_Point}/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

/** What the form holds. Empty text means not chosen. */
export type NewProcess = {
  name: string;
  area: string;
  level: AccessLevel | '';
  teams: string[];
  approverId: string;
  groupId: string;
};

export type FormState = { values: NewProcess; errors: Partial<Record<keyof NewProcess, string>> };

/** What the form offers. */
export type NewProcessOptions = {
  owner: string;
  areas: string[];
  teams: string[];
  ownTeams: string[];
  /** Groups this person can see. */
  groups: (GroupLink & { area: string })[];
  approvers: { id: string; label: string }[];
};
