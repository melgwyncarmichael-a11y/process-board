import type { Role } from './types';

export type TaskKind = 'verify' | 'approve' | 'answer' | 'access_request' | 'consent';

export type Task = {
  id: string;
  kind: TaskKind;
  title: string;
  /** The process, and its draft or version. */
  detail: string;
  due: string;
  /** Someone else can't carry on until this is done. */
  blocking: boolean;
  href: string;
  action: string;
};

export type ProcessItem = { id: string; name: string; status: string; role: Role };
export type ActivityItem = { id: string; actor: string; text: string; comment?: string; when: string };

export type HomeData = {
  summary: string;
  tiles: { blocking: number; yours: number; verifiedThisMonth: number; approved: number };
  tasks: Task[];
  yours: ProcessItem[];
  canView: ProcessItem[];
  activity: ActivityItem[];
};
