import type { AreaRow } from './areas';
import type { Task } from './home';
import type { GroupLink } from './types';

export type { GroupLink };

export type GroupListItem = GroupLink & {
  area: string;
  /** Processes in it this person can open. */
  open: number;
};

/** A process this person owns, which they may put in the group or take out. */
export type GroupChoice = GroupLink & {
  inGroup: boolean;
  /** The other group it is in now. */
  elsewhere?: string;
};

export type Group = GroupLink & {
  area: string;
  creator: string;
  /** Rename or remove it. */
  canManage: boolean;
  summary: string;
  rows: AreaRow[];
  tasks: Task[];
  choices: GroupChoice[];
};

export type GroupState = { values: { name: string; area: string }; errors: { name?: string; area?: string } };
