import type { Task } from './home';
import type { Stage } from './library';

export type AreaCard = {
  name: string;
  /** Processes the company plans to map here. The same for everyone. */
  planned: number;
  /** Processes this person can open. */
  open: number;
  status: string;
};

export type AreaRow = {
  id: string;
  name: string;
  area: string;
  stage: Stage;
  sources: number;
  /** null until there is a draft. */
  openQuestions: number | null;
  owner: string;
};

export type Areas = { company: string; summary: string; cards: AreaCard[]; rows: AreaRow[]; tasks: Task[] };
